// Deathloom fork (N19): overlay position presets. Saves where the over-the-game
// panels (HUD) and the overlay widgets sit, with their sizes, under a name and the
// screen size they were made on, so a second monitor or another resolution gets
// its own layout back in one click. Pure (no Vue, no Config import).

export interface XY { x: number, y: number }
export interface WH { w: number, h: number }
export interface WidgetPlace { wmId: number, wmType: string, anchor: { pos: string, x: number, y: number } }

export interface LayoutPreset {
  name: string
  // "2560×1440" of the screen it was saved on
  screen: string
  at: number
  hudPos: Record<string, XY>
  hudDims: Record<string, WH>
  widgets: WidgetPlace[]
}

export const MAX_PRESETS = 12

// the parts of the config a preset reads and writes
export interface LayoutConfig {
  widgets: Array<{ wmId: number, wmType: string, anchor?: unknown }>
  pob?: { hud?: { pos?: Record<string, XY>, dims?: Partial<Record<string, WH>> }, layoutPresets?: unknown }
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
type Loose = Record<string, unknown>
const obj = (v: unknown): v is Loose => !!v && typeof v === 'object'
const isXY = (v: unknown): v is XY => obj(v) && num(v.x) && num(v.y)
const isWH = (v: unknown): v is WH => obj(v) && num(v.w) && num(v.h) && v.w > 0 && v.h > 0
const isAnchor = (v: unknown): v is WidgetPlace['anchor'] => obj(v) && typeof v.pos === 'string' && num(v.x) && num(v.y)

export function screenLabel (w: number, h: number): string {
  return `${Math.round(w)}×${Math.round(h)}`
}

function pick<T> (rec: unknown, ok: (v: unknown) => v is T): Record<string, T> {
  if (!rec || typeof rec !== 'object') return {}
  return Object.fromEntries(Object.entries(rec as Record<string, unknown>).filter(([, v]) => ok(v)).map(([k, v]) => [k, structuredClone(v as T)]))
}

export function capturePreset (config: LayoutConfig, name: string, screen: string, now = Date.now()): LayoutPreset {
  return {
    name: name.trim().slice(0, 40) || screen,
    screen,
    at: now,
    hudPos: pick(config.pob?.hud?.pos, isXY),
    hudDims: pick(config.pob?.hud?.dims, isWH),
    widgets: config.widgets.flatMap(w => isAnchor(w.anchor) ? [{ wmId: w.wmId, wmType: w.wmType, anchor: { ...w.anchor } }] : [])
  }
}

// puts the preset's places back; widgets are matched by id and type (a removed
// widget is skipped, one added later keeps its place). Returns how many moved.
export function applyPreset (config: LayoutConfig, p: LayoutPreset): number {
  let moved = 0
  for (const place of p.widgets) {
    const w = config.widgets.find(w => w.wmId === place.wmId && w.wmType === place.wmType)
    if (w && isAnchor(w.anchor)) { w.anchor = { ...place.anchor }; moved++ }
  }
  const hud = config.pob?.hud
  if (hud) {
    if (hud.pos) {
      for (const [k, v] of Object.entries(p.hudPos)) { if (k in hud.pos) { hud.pos[k] = { ...v }; moved++ } }
    }
    hud.dims = { ...p.hudDims }
  }
  return moved
}

export function readPresets (raw: unknown): LayoutPreset[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((p: unknown): LayoutPreset[] => {
    if (!obj(p) || typeof p.name !== 'string' || typeof p.screen !== 'string' || !Array.isArray(p.widgets)) return []
    return [{
      name: p.name.slice(0, 40),
      screen: p.screen.slice(0, 20),
      at: num(p.at) ? p.at : 0,
      hudPos: pick(p.hudPos, isXY),
      hudDims: pick(p.hudDims, isWH),
      widgets: (p.widgets as unknown[]).flatMap((w): WidgetPlace[] =>
        obj(w) && num(w.wmId) && typeof w.wmType === 'string' && isAnchor(w.anchor)
          ? [{ wmId: w.wmId, wmType: w.wmType, anchor: { pos: w.anchor.pos, x: w.anchor.x, y: w.anchor.y } }]
          : [])
    }]
  }).slice(0, MAX_PRESETS)
}

// save (same name replaces), newest first
export function savePreset (list: LayoutPreset[], p: LayoutPreset): LayoutPreset[] {
  return [p, ...list.filter(x => x.name !== p.name)].slice(0, MAX_PRESETS)
}

// presets for this screen first
export function sortForScreen (list: LayoutPreset[], screen: string): LayoutPreset[] {
  return [...list].sort((a, b) => Number(b.screen === screen) - Number(a.screen === screen) || b.at - a.at)
}
