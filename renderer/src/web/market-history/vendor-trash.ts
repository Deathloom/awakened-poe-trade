// Deathloom fork (backlog #31): vendor-trash filter. Items the instant price card
// showed as cheap are offered for hiding in the loot filter (Settings → Loot filter,
// and a hint in the loot filter editor). Pure logic only (tests/vendor-trash.test.mjs).

export type CheapUnit = 'chaos' | 'exalted'

export interface CheapFind {
  // the game's base type name (what a filter's BaseType line names)
  base: string
  // price of one, in small units (chaos in PoE1, exalted or chaos in PoE2)
  each: number
  unit: CheapUnit
  at: string
}

// under one small unit counts as cheap
export const CHEAP_UNDER = 1
export const MAX_CHEAP = 12

// the same check main makes before it writes a name into the add-on
export function safeBase (name: unknown): name is string {
  if (typeof name !== 'string') return false
  const s = name.trim()
  return s.length >= 2 && s.length <= 60 && /^[\p{L}\p{N} ',.:-]+$/u.test(s)
}

// A cheap find from a price card, or null. Uniques never: a filter names them by
// their base type, so hiding one would hide every unique on that base.
export function cheapFind (base: string, each: number, unit: CheapUnit, unique: boolean, now = new Date()): CheapFind | null {
  if (unique || !safeBase(base)) return null
  if (!(each > 0) || each >= CHEAP_UNDER) return null
  return { base: base.trim(), each, unit, at: now.toISOString() }
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

// newest first, one per base, at most MAX_CHEAP
export function pushCheap (list: readonly CheapFind[], find: CheapFind): CheapFind[] {
  return [find, ...list.filter(f => !same(f.base, find.base))].slice(0, MAX_CHEAP)
}

export function dropCheap (list: readonly CheapFind[], base: string): CheapFind[] {
  return list.filter(f => !same(f.base, base))
}

// what was stored (another window, an older version): only sane entries
export function parseCheap (raw: string | null): CheapFind[] {
  let v: unknown
  try { v = JSON.parse(raw ?? '[]') } catch { return [] }
  if (!Array.isArray(v)) return []
  return v.filter((f): f is CheapFind => f != null && typeof f === 'object' &&
    safeBase(f.base) && typeof f.each === 'number' && f.each > 0 &&
    (f.unit === 'chaos' || f.unit === 'exalted') && typeof f.at === 'string' && !Number.isNaN(Date.parse(f.at)))
    .slice(0, MAX_CHEAP)
}

interface EditLike { base: string, rarity?: string, show: boolean, rule?: unknown }

// is it hidden already by an edit for the whole base (any rarity)? The newest edit wins.
export function hiddenByEdit (base: string, edits: readonly EditLike[]): boolean {
  for (let i = edits.length - 1; i >= 0; i--) {
    const e = edits[i]
    if (!e.rule && !e.rarity && same(e.base, base)) return !e.show
  }
  return false
}

// the finds still worth offering
export function offerable (list: readonly CheapFind[], edits: readonly EditLike[]): CheapFind[] {
  return list.filter(f => !hiddenByEdit(f.base, edits))
}
