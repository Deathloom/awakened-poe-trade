// Deathloom fork (PoE2 wave 5): build sharing in PoE2. Pure logic only (no Electron),
// tested in tests/pob2-lite.test.mjs.
//
// PoE2 runs the PoB fork's SyncServer.lua inside PoB-PoE2's folder with its own
// BuildSync.json in PoB-PoE2's user folder (Documents\Path of Building (PoE2)). The
// GitHub sign-in is the same (Windows Credential Manager), and so are the repos: the
// sync's "root" folder is "poe2" there and "poe1" for PoE1, so the two games' builds
// never mix. The first time, the PoE2 file takes PoE1's sync settings (owner, repos,
// player, auto sync), so friends set nothing up twice.

export const POE2_SYNC_ROOT = 'poe2'

const COPIED_SETTINGS = ['owner', 'repo', 'branch', 'player', 'repoPrefix'] as const
const COPIED_PREFS = ['autoSync', 'setupAsked'] as const

function parse (text: string | null): Record<string, any> | null {
  if (!text) return null
  try {
    const v = JSON.parse(text)
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null
  } catch { return null }
}

// The PoE2 BuildSync.json to write before a sync run, or null when it is fine as it is.
//   poe1Text  PoE1's BuildSync.json ('' / null: none)
//   poe2Text  PoE2's BuildSync.json so far (null: none yet)
//   buildsDir PoB-PoE2's build folder (always wins: PoB-PoE2's Settings.xml decides it)
export function poe2SyncFile (poe1Text: string | null, poe2Text: string | null, buildsDir: string): string | null {
  const have = parse(poe2Text)
  const out: Record<string, any> = have ? { ...have } : {}
  if (!have) {
    const poe1 = parse(poe1Text)
    const settings: Record<string, unknown> = {}
    const prefs: Record<string, unknown> = {}
    for (const k of COPIED_SETTINGS) if (typeof poe1?.settings?.[k] === 'string') settings[k] = poe1.settings[k]
    for (const k of COPIED_PREFS) if (typeof poe1?.prefs?.[k] === 'boolean') prefs[k] = poe1.prefs[k]
    out.settings = settings
    out.prefs = prefs
    out.state = {}
  }
  const settings = (out.settings && typeof out.settings === 'object') ? { ...out.settings } : {}
  settings.root = POE2_SYNC_ROOT
  out.settings = settings
  // PoB keeps it with a trailing slash and joins names straight onto it
  out.buildPath = buildsDir.replace(/[\\/]+$/, '') + '/'
  if (have && have.settings?.root === POE2_SYNC_ROOT && have.buildPath === out.buildPath) return null
  return JSON.stringify(out, null, 2)
}

// PoE2 player folder from the PoE2 BuildSync.json ('' if none or not a plain folder name)
export function poe2SyncPlayer (poe2Text: string | null): string {
  const p = parse(poe2Text)?.settings?.player
  return typeof p === 'string' && /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(p) ? p : ''
}

// PoB-PoE2 saves into the build folder itself; Push uploads only <builds>\<player>.
// Builds lying loose in the build folder that "Share my PoE2 builds" moves into the
// player folder: .xml files only, never one whose name is already taken there.
export function looseBuildMoves (rootFiles: string[], playerFiles: string[]): Array<{ name: string, skip?: 'exists' }> {
  const taken = new Set(playerFiles.map(f => f.toLowerCase()))
  return rootFiles
    .filter(f => f.toLowerCase().endsWith('.xml') && !f.startsWith('.') && !/[\\/]/.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .map(name => taken.has(name.toLowerCase()) ? { name, skip: 'exists' as const } : { name })
}
