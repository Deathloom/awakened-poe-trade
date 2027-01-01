// Deathloom fork (1 Jan 2027, idea H7): settings sync through the Discord sign-in. Off unless
// you turn it on. What goes up is your settings without this PC's own things: the game's
// folders and window title, and where each panel sits on screen. Pure; tested in
// tests/settings-sync.test.mjs. The file is encrypted on this PC with a key only your own
// keys make (private-vault.ts), so the login service and friends you share builds with can't read it.

// this PC's own settings, never sent and never replaced by a load
export const PC_ONLY_KEYS = ['clientLog', 'gameConfig', 'clientLogPoe2', 'gameConfigPoe2', 'windowTitle'] as const
// where a panel sits (kept per PC)
const PLACE_KEYS = new Set(['anchor', 'pos', 'position', 'bounds', 'wmPos', 'x', 'y', 'width', 'height', 'size'])

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => v != null && typeof v === 'object' && !Array.isArray(v)

function withoutPlaces (w: Obj): Obj {
  const out: Obj = {}
  for (const [k, v] of Object.entries(w)) if (!PLACE_KEYS.has(k)) out[k] = v
  return out
}

export function syncableSettings (config: Obj): Obj {
  const c: Obj = JSON.parse(JSON.stringify(config))
  for (const k of PC_ONLY_KEYS) delete c[k]
  if (Array.isArray(c.widgets)) c.widgets = (c.widgets as unknown[]).map(w => isObj(w) ? withoutPlaces(w) : w)
  // settings sync's own switch stays as each PC has it
  if (isObj(c.pob)) delete (c.pob as Obj).settingsSync
  return c
}

// a loaded copy over this PC's settings: this PC keeps its own folders, title, panel places
// and any panel the copy doesn't know; panels match by wmType and wmId
export function mergeSynced (local: Obj, synced: Obj): Obj {
  const out: Obj = { ...JSON.parse(JSON.stringify(local)), ...JSON.parse(JSON.stringify(syncableSettings(synced))) }
  for (const k of PC_ONLY_KEYS) if (k in local) out[k] = local[k]
  if (isObj(local.pob)) out.pob = { ...(isObj(out.pob) ? out.pob : {}), settingsSync: (local.pob as Obj).settingsSync }
  const localW = Array.isArray(local.widgets) ? local.widgets as Obj[] : []
  const syncedW = Array.isArray(synced.widgets) ? (synced.widgets as unknown[]).filter(isObj) : []
  out.widgets = localW.map(lw => {
    const sw = syncedW.find(w => w.wmType === lw.wmType && w.wmId === lw.wmId)
    if (!sw) return lw
    const merged: Obj = { ...lw, ...withoutPlaces(sw) }
    for (const k of PLACE_KEYS) if (k in lw) merged[k] = lw[k]
    return merged
  })
  return out
}

// keep the upload small and refuse junk
export const SETTINGS_MAX_BYTES = 512 * 1024
export function checkSettingsText (text: string): Obj | null {
  if (typeof text !== 'string' || text.length === 0 || text.length > SETTINGS_MAX_BYTES) return null
  try {
    const v = JSON.parse(text)
    return isObj(v) && Array.isArray(v.widgets) ? v : null
  } catch { return null }
}
