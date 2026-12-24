// Deathloom fork (22 Dec idea 23): uncut gem level advisor (PoE2, Gems tab). Which
// Uncut Skill / Spirit Gem level your character can use now, the next unlock, and
// what the top levels cost on poe.ninja. Level needs are PoB-PoE2's skill data
// (levelRequirement per gem level, the same for every skill). PoE2 only: PoE1 has
// no uncut gems. Support gems (tiers, not levels) are left out. Pure parts here.

// character level needed for gem levels 1..20 (gem level 1 has no need)
export const GEM_LEVEL_REQ = [1, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90]
export type UncutKind = 'Skill' | 'Spirit'
export const UNCUT_KINDS: UncutKind[] = ['Skill', 'Spirit']

export function maxGemLevel (charLevel: number): number {
  let n = 0
  for (let i = 0; i < GEM_LEVEL_REQ.length; i++) if (GEM_LEVEL_REQ[i] <= charLevel) n = i + 1
  return Math.max(1, n)
}

export function nextUnlock (charLevel: number): { level: number, at: number } | null {
  const n = maxGemLevel(charLevel)
  return n < GEM_LEVEL_REQ.length ? { level: n + 1, at: GEM_LEVEL_REQ[n] } : null
}

export const uncutName = (kind: UncutKind, level: number) => `Uncut ${kind} Gem (Level ${level})`

export interface UncutRow { level: number, name: string, price?: number }
export interface UncutAdvice { max: number, rows: UncutRow[], pick?: UncutRow, cheaperNote?: string }

// The top 3 levels you can use, priced. Pick: the highest level unless one level
// lower costs a third or less, then that one, with a note saying why.
export function uncutAdvice (charLevel: number, kind: UncutKind, price: (name: string) => number | undefined): UncutAdvice {
  const max = maxGemLevel(charLevel)
  const rows: UncutRow[] = []
  for (let l = max; l >= Math.max(1, max - 2); l--) {
    const name = uncutName(kind, l)
    const p = price(name)
    rows.push({ level: l, name, ...(typeof p === 'number' && Number.isFinite(p) ? { price: p } : {}) })
  }
  const top = rows[0]
  const below = rows[1]
  if (top.price != null && below?.price != null && below.price * 3 <= top.price) {
    return { max, rows, pick: below, cheaperNote: `Level ${below.level} costs a third or less of level ${top.level}; one level less is a small step.` }
  }
  return { max, rows, pick: top.price != null ? top : rows.find(r => r.price != null) }
}
