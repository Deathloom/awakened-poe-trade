// Deathloom fork (idea 31): "Changed from default" in Settings. Lists what differs
// from a fresh install and which settings page each change is on. Pure
// (unit-tested in tests/settings-changed.test.mjs).

export interface SettingChange {
  // where it is in the config, e.g. 'fontSize', 'appearance.theme', 'widgets.price-check.showSeller'
  path: string
  // the setting's own name (last part of path)
  key: string
  // the panel it belongs to, for settings kept on a panel (price-check, item-check, …)
  widget?: string
}

type Obj = Record<string, unknown>

// kept by the app itself, never "changed" by you
const SKIP_TOP = new Set(['configVersion', 'widgets'])

const isObj = (v: unknown): v is Obj => v != null && typeof v === 'object' && !Array.isArray(v)

function same (a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

// a setting that a fresh install doesn't have counts as changed only once it holds something
function isEmpty (v: unknown): boolean {
  return v == null || v === false || v === 0 || v === '' ||
    (Array.isArray(v) && v.length === 0) || (isObj(v) && Object.keys(v).length === 0)
}

function differs (cur: unknown, def: unknown): boolean {
  if (cur === undefined) return false
  if (def === undefined) return !isEmpty(cur)
  return !same(cur, def)
}

function diffObj (cur: Obj, def: Obj, prefix: string, out: SettingChange[], opts: { depth: number, skip?: (k: string) => boolean, widget?: string }) {
  for (const k of Object.keys(cur)) {
    if (opts.skip?.(k)) continue
    const a = cur[k]
    const b = def[k]
    if (opts.depth > 0 && isObj(a) && isObj(b)) {
      diffObj(a, b, `${prefix}${k}.`, out, { depth: opts.depth - 1, widget: opts.widget })
    } else if (differs(a, b)) {
      out.push({ path: `${prefix}${k}`, key: k, widget: opts.widget })
    }
  }
}

// every setting that differs from the defaults
export function changedSettings (cfg: Obj, defaults: Obj): SettingChange[] {
  const out: SettingChange[] = []
  diffObj(cfg, defaults, '', out, { depth: 1, skip: k => SKIP_TOP.has(k) })

  // panels: only types there is one of (several image strips are your own content)
  const widgets = (Array.isArray(cfg.widgets) ? cfg.widgets : []) as Obj[]
  const defWidgets = (Array.isArray(defaults.widgets) ? defaults.widgets : []) as Obj[]
  const count = new Map<string, number>()
  for (const w of widgets) count.set(String(w.wmType), (count.get(String(w.wmType)) ?? 0) + 1)
  for (const w of widgets) {
    const type = String(w.wmType)
    if (count.get(type) !== 1) continue
    const d = defWidgets.find(x => x.wmType === type)
    if (!d) continue
    diffObj(w, d, `widgets.${type}.`, out, { depth: 0, skip: k => k.startsWith('wm'), widget: type })
  }
  return out
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')

// the page sources that name this setting ('key' or .key), and its panel type if it has one
export function pageHasSetting (src: string, c: SettingChange): boolean {
  if (c.widget && !src.includes(`'${c.widget}'`)) return false
  return new RegExp(`['".]${escape(c.key)}\\b`).test(src)
}

// page id → its changes; changes no page names go under ''
export function changesByPage (changes: SettingChange[], sources: Map<string, string>): Map<string, SettingChange[]> {
  const out = new Map<string, SettingChange[]>()
  for (const c of changes) {
    let placed = false
    for (const [id, src] of sources) {
      if (!pageHasSetting(src, c)) continue
      placed = true
      out.set(id, [...(out.get(id) ?? []), c])
    }
    if (!placed) out.set('', [...(out.get('') ?? []), c])
  }
  return out
}

// fontSize → font size, showSeller → show seller
export function settingName (key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase()
}
