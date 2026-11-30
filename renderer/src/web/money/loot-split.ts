// Deathloom fork (N3): party loot split. Type the drop's value and who was in
// the party (with a weight for who did more), get each person's share in whole
// chaos (PoE1) or exalted (PoE2), with divines for the big part. Copy only:
// the player pastes the line in chat themselves (nothing is typed into the game).

export const SPLIT_KEY = 'deathloom.loot-split.v1'
export const MAX_MEMBERS = 12
export const MAX_NAME = 30
export const MAX_WEIGHT = 10

export interface Member {
  name: string
  // share weight: 1 = normal share, 2 = double (carried, ran the maps…), 0 = none
  weight: number
}

export interface SplitState {
  members: Member[]
  // last drop name typed (optional, only for the copied line)
  drop: string
}

export function cleanName (s: unknown): string {
  return typeof s === 'string' ? s.replace(/[\r\n\t]/g, ' ').trim().slice(0, MAX_NAME) : ''
}

export function cleanWeight (n: unknown): number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.min(MAX_WEIGHT, Math.round(n * 100) / 100) : 1
}

export function defaultState (): SplitState {
  return { members: [{ name: 'Me', weight: 1 }, { name: '', weight: 1 }], drop: '' }
}

export function loadSplit (): SplitState {
  try {
    const raw = JSON.parse(localStorage.getItem(SPLIT_KEY) ?? 'null')
    if (raw && typeof raw === 'object' && Array.isArray(raw.members)) {
      const members = (raw.members as unknown[])
        .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
        .slice(0, MAX_MEMBERS)
        .map(m => ({ name: cleanName(m.name), weight: cleanWeight(m.weight) }))
      if (members.length) return { members, drop: cleanName(raw.drop) }
    }
  } catch {}
  return defaultState()
}

export function saveSplit (s: SplitState) {
  try { localStorage.setItem(SPLIT_KEY, JSON.stringify(s)) } catch {}
}

export interface Share {
  name: string
  weight: number
  // whole small-currency units (chaos or exalted)
  core: number
}

// Split `total` whole units by weight. Largest remainder: shares add up to the
// total exactly; leftover units go to the biggest fractions (earlier rows on ties).
export function splitLoot (total: number, members: Member[]): Share[] {
  const units = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0
  const sum = members.reduce((a, m) => a + m.weight, 0)
  if (!units || sum <= 0) return members.map(m => ({ name: m.name, weight: m.weight, core: 0 }))
  const exact = members.map(m => units * m.weight / sum)
  const out = members.map((m, i) => ({ name: m.name, weight: m.weight, core: Math.floor(exact[i]) }))
  let left = units - out.reduce((a, s) => a + s.core, 0)
  const order = exact.map((e, i) => ({ i, frac: e - Math.floor(e) }))
    .filter(x => members[x.i].weight > 0)
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (const x of order) {
    if (left <= 0) break
    out[x.i].core++
    left--
  }
  return out
}

// Value typed in divines or in the small unit -> whole small units (null: no divine rate yet)
export function toCore (amount: number, unit: 'div' | 'core', divRate: number | null): number | null {
  if (!Number.isFinite(amount) || amount <= 0) return 0
  if (unit === 'core') return Math.round(amount)
  if (!divRate || divRate <= 0) return null
  return Math.round(amount * divRate)
}

// "2 div 35 c", "80 ex", "1 div". Divines only from a whole one up.
export function fmtShare (core: number, divRate: number | null, short: string): string {
  if (divRate && divRate > 0 && core >= divRate) {
    const d = Math.floor(core / divRate)
    const rest = Math.round(core - d * divRate)
    return rest > 0 ? `${d} div ${rest} ${short}` : `${d} div`
  }
  return `${core} ${short}`
}

// One chat-friendly line for the whole party
export function splitLine (opts: { drop: string, total: number, shares: Share[], divRate: number | null, short: string }): string {
  const { total, shares, divRate, short } = opts
  const drop = cleanName(opts.drop)
  const named = shares.filter(s => s.weight > 0)
  const head = `${drop ? `${drop} ` : 'Loot '}split ${fmtShare(total, divRate, short)}` +
    (divRate && total >= divRate ? ` (${total} ${short}, 1 div = ${Math.round(divRate)} ${short})` : '')
  const parts = named.map((s, i) => `${s.name || `#${i + 1}`}${s.weight !== 1 ? ` x${s.weight}` : ''} ${fmtShare(s.core, divRate, short)}`)
  return `${head}: ${parts.join(', ')}`
}
