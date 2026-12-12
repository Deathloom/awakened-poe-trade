// Deathloom fork (backlog #19): best mod per slot. For one of the build's gear items,
// each mod its base can roll (top tier the item level allows, one per mod group) is
// added to the item, and Path of Building says what that one mod is worth to the
// build (DPS %, eHP %). Ranked, highest first. One PoB calculation per mod, one at a
// time, only on click. PoE1 and PoE2. Pure (tested in tests/best-mods.test.mjs).

export interface PoolMod { id: string, type: 'Prefix' | 'Suffix', group: string, level: number, weight: number, text: string[] }
export interface ModCandidate { id: string, group: string, type: 'Prefix' | 'Suffix', lines: string[] }

export const MAX_MOD_CHECKS = 30

// "+(80-89) to maximum Life" → "+89 to maximum Life"; "(-10--5)" → "-5"
export function maxRoll (line: string): string {
  return line.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a: string, b: string) => {
    const x = Number(a); const y = Number(b)
    return String(Math.abs(y) >= Math.abs(x) ? y : x)
  })
}

// the item's mod lines as numbers-free keys, to skip what it already has
function shape (line: string): string {
  return line.toLowerCase().replace(/[+-]?\(.*?\)|[+-]?\d+(\.\d+)?/g, '#').replace(/\s+/g, ' ').trim()
}

// one candidate per mod group: the highest-level tier (the pool is already limited
// to the item level). Groups the item already has a line of are left out. The most
// common groups first (spawn weight), capped.
export function modCandidates (pool: readonly PoolMod[], itemLines: readonly string[], max = MAX_MOD_CHECKS): ModCandidate[] {
  const have = new Set(itemLines.map(shape))
  const best = new Map<string, PoolMod>()
  const weight = new Map<string, number>()
  for (const m of pool) {
    if (!m.text.length || !(m.weight > 0)) continue
    weight.set(m.group, (weight.get(m.group) ?? 0) + m.weight)
    const cur = best.get(m.group)
    if (!cur || m.level > cur.level) best.set(m.group, m)
  }
  return [...best.values()]
    .filter(m => !m.text.some(t => have.has(shape(t))))
    .sort((a, b) => (weight.get(b.group) ?? 0) - (weight.get(a.group) ?? 0) || a.group.localeCompare(b.group))
    .slice(0, max)
    .map(m => ({ id: m.id, group: m.group, type: m.type, lines: m.text.map(maxRoll) }))
}

// the item text with extra mod lines after its last explicit mod (or at the end)
export function withMod (itemText: string, lastExplicit: string | undefined, lines: readonly string[]): string {
  const rows = itemText.replace(/\r\n?/g, '\n').split('\n')
  let at = -1
  if (lastExplicit) {
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i].trim() === lastExplicit.trim() || rows[i].trim() === `${lastExplicit.trim()} (crafted)`) { at = i; break }
    }
  }
  if (at === -1) return [...rows, ...lines].join('\n')
  return [...rows.slice(0, at + 1), ...lines, ...rows.slice(at + 1)].join('\n')
}

export interface ModGain { candidate: ModCandidate, dpsPct: number, ehpPct: number, score: number }

// helpful ones first; nothing under 0.05 % counts as a gain
export function rankModGains (gains: readonly ModGain[]): { helps: ModGain[], none: number } {
  const helps = gains.filter(g => g.score > 0.05).sort((a, b) => b.score - a.score)
  return { helps, none: gains.length - helps.length }
}
