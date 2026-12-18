// Deathloom fork (backlog idea 32, 17 Dec 2026): a quick bar on the overlay bar.
// Right-click a panel button to pin it to the front; pinned panels come first, in the
// order they were pinned, then the rest in the usual tab order. Kept per game.
import { gameKey } from '../game-storage'

export const MENU_PINS_KEY = 'deathloom.menu.pinned.v1'
export const MAX_PINS = 8

export function parsePins (raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(v)) return []
    const out: string[] = []
    for (const x of v) if (typeof x === 'string' && x.length <= 60 && !out.includes(x)) out.push(x)
    return out.slice(0, MAX_PINS)
  } catch { return [] }
}

// pin or unpin a panel type; the oldest pin drops off past the limit
export function togglePin (pins: readonly string[], type: string): string[] {
  if (pins.includes(type)) return pins.filter(p => p !== type)
  return [...pins, type].slice(-MAX_PINS)
}

// pinned first (pin order), then the rest as given; keeps every item
export function sortPinned<T> (items: readonly T[], typeOf: (x: T) => string, pins: readonly string[]): T[] {
  const rank = (x: T) => { const i = pins.indexOf(typeOf(x)); return i < 0 ? pins.length : i }
  return items.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map(({ x }) => x)
}

export function loadPins (): string[] {
  try { return parsePins(localStorage.getItem(gameKey(MENU_PINS_KEY))) } catch { return [] }
}

export function savePins (pins: readonly string[]): void {
  try { localStorage.setItem(gameKey(MENU_PINS_KEY), JSON.stringify(pins)) } catch {}
}
