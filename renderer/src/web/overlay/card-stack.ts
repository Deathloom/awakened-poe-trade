// Deathloom fork (17 Dec 2026, idea 29): cards over the game that open in the same
// corner line up one under the other instead of covering each other. Pure math here;
// Widget.vue keeps the list of open cards and their heights.

export interface StackCard {
  id: number
  // same corner = same anchor point (rounded to whole % of the screen)
  key: string
  // first open first: it keeps its place, later ones go after it
  openedAt: number
  // px, as drawn
  height: number
}

export function anchorKey (a: { pos: string, x: number, y: number }): string {
  return `${a.pos}:${Math.round(a.x)}:${Math.round(a.y)}`
}

// how far (px) to push each card from its anchor so cards in one corner don't overlap
export function stackOffsets (cards: readonly StackCard[], gap = 6): Record<number, number> {
  const out: Record<number, number> = {}
  const byKey = new Map<string, StackCard[]>()
  for (const c of cards) {
    const list = byKey.get(c.key)
    if (list) list.push(c); else byKey.set(c.key, [c])
  }
  for (const list of byKey.values()) {
    list.sort((a, b) => a.openedAt - b.openedAt || a.id - b.id)
    let off = 0
    for (const c of list) {
      out[c.id] = off
      off += Math.max(0, c.height) + gap
    }
  }
  return out
}

// cards anchored at the bottom grow upwards; all others grow downwards
export function stackSign (pos: string): 1 | -1 {
  return pos.startsWith('b') ? -1 : 1
}

// idea 30: how see-through a card is, 30–100 % (missing or out of range = solid)
export const CARD_OPACITY_MIN = 30
export function cardOpacity (pct: number | undefined): number {
  if (typeof pct !== 'number' || !Number.isFinite(pct)) return 1
  return Math.min(100, Math.max(CARD_OPACITY_MIN, Math.round(pct))) / 100
}

// card text size: a scale for the card only (0 = same as the app's text)
export function cardScale (cardPx: number, appPx: number): number {
  if (!cardPx || !appPx || cardPx < 10 || cardPx > 32) return 1
  return Math.round((cardPx / appPx) * 1000) / 1000
}
