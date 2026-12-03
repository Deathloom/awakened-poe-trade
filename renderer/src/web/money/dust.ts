// Deathloom fork (Codex tools 3/3, woke W10 "Disenchant"): Thaumaturgic Dust per chaos.
// Kingsmarch disenchanting turns a unique into dust; how much depends on the unique's
// own disenchant value (in the app's item data, updated each patch), item level,
// quality, influences and corruption implicits. This ranks uniques by dust for the
// chaos they cost on poe.ninja, so you know which cheap uniques are worth buying or
// keeping to disenchant.
// Idea credit: the Codex "Dust" tab of Vlad-Linnik/awakened-poe-trade-loot-filter (MIT);
// our own rewrite with poe.ninja prices. Pure logic, tested in tests/dust.test.mjs.

export interface DustSettings {
  itemLevel: number
  quality: number
  // influences + corruption implicits: +50 % each
  extras: number
}

export const DEFAULT_DUST: DustSettings = { itemLevel: 84, quality: 0, extras: 0 }

/** Same formula as the price check's dust line (Parser.ts calcDisenchantDust). */
export function dustValue (disenchantValue: number, s: DustSettings): number {
  const ilvl = s.itemLevel
  const mid = Math.min(Math.max(ilvl, 46), 68) - 46
  const top = Math.min(Math.max(ilvl, 68), 84) - 68
  const levelTerm = 50 + 2 * mid + Math.floor(3 * mid / 11) + 25 * top
  const factors = (100 + s.extras * 50 + s.quality * 2) / 100
  // tiny nudge: some products land on x.9999… in floating point
  return Math.floor(disenchantValue * 5 * levelTerm * factors + 1e-6)
}

export function clampSettings (s: Partial<DustSettings> | null | undefined): DustSettings {
  const int = (v: unknown, lo: number, hi: number, d: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d
  return {
    itemLevel: int(s?.itemLevel, 1, 100, DEFAULT_DUST.itemLevel),
    quality: int(s?.quality, 0, 30, DEFAULT_DUST.quality),
    extras: int(s?.extras, 0, 6, DEFAULT_DUST.extras)
  }
}

export interface DustUnique {
  // English name (poe.ninja's) and the name shown in the client's language
  refName: string
  name: string
  base: string
  disenchantValue: number
}

export interface PricedUnique {
  ns: string
  name: string
  variant?: string
  chaos: number
  url?: string
}

export interface DustRow extends DustUnique {
  dust: number
  chaos: number | null
  // dust per chaos (null: no price)
  perChaos: number | null
  url?: string
}

/** Cheapest poe.ninja price per unique name (any variant: links, base). */
export function cheapestUniques (items: Iterable<PricedUnique>): Map<string, PricedUnique> {
  const out = new Map<string, PricedUnique>()
  for (const it of items) {
    if (it.ns !== 'UNIQUE' || !Number.isFinite(it.chaos) || it.chaos <= 0) continue
    const have = out.get(it.name)
    if (!have || it.chaos < have.chaos) out.set(it.name, it)
  }
  return out
}

export function dustRows (uniques: DustUnique[], items: PricedUnique[], s: DustSettings): DustRow[] {
  const prices = cheapestUniques(items)
  const seen = new Set<string>()
  const out: DustRow[] = []
  for (const u of uniques) {
    if (seen.has(u.refName) || !(u.disenchantValue > 0)) continue
    seen.add(u.refName)
    const p = prices.get(u.refName)
    const dust = dustValue(u.disenchantValue, s)
    out.push({ ...u, dust, chaos: p?.chaos ?? null, perChaos: p ? dust / p.chaos : null, url: p?.url })
  }
  return out
}

export type DustSort = 'perChaos' | 'dust' | 'name'

export function sortDust (rows: DustRow[], by: DustSort): DustRow[] {
  const key = (r: DustRow) => by === 'perChaos' ? (r.perChaos ?? -1) : r.dust
  return [...rows].sort((a, b) => by === 'name' ? a.name.localeCompare(b.name) : (key(b) - key(a)) || a.name.localeCompare(b.name))
}

/** "1.2M", "34k", "950" */
export function compactNumber (n: number): string {
  if (n >= 1e6) return `${Number((n / 1e6).toFixed(n >= 1e7 ? 0 : 1))}M`
  if (n >= 1e3) return `${Number((n / 1e3).toFixed(n >= 1e4 ? 0 : 1))}k`
  return String(Math.round(n))
}
