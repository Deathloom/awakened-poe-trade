// Deathloom fork (W6, idea from guybnd/woke-poe-trade, MIT; own rewrite):
// an unidentified unique can become any unique on its base. Price each one at
// poe.ninja and sum up the gamble (worst / average / best). GGG publishes no
// drop weights, so the average assumes every unique on the base is equally
// likely, and the UI says so. Pure logic; poe.ninja prices only.

export interface PriceListing {
  ns: string
  name: string
  variant?: string
  // poe.ninja value in the game's base currency (chaos in PoE1, ex in PoE2)
  chaos: number
}

// "6L", "5L" (linked variants) and "Relic" are dearer copies of the same unique
const SKIP_VARIANT = /(^|, )(\dL|Relic)(,|$)/

// cheapest plain listing of `name`; one that names the base wins over others
export function uniquePrice (name: string, base: string, listings: readonly PriceListing[]): number | null {
  const own = listings.filter(l => l.ns === 'UNIQUE' && l.name === name && Number.isFinite(l.chaos) && l.chaos > 0)
  if (!own.length) return null
  const plain = own.filter(l => !l.variant || !SKIP_VARIANT.test(l.variant))
  const pool = plain.length ? plain : own
  const onBase = pool.filter(l => l.variant?.split(', ').includes(base))
  const pick = onBase.length ? onBase : pool
  return Math.min(...pick.map(l => l.chaos))
}

export interface GambleRow { name: string, chaos: number | null }

export interface GambleSummary {
  // uniques on the base, and how many of them poe.ninja prices
  total: number
  priced: number
  worst: number
  best: number
  // equal odds over the priced ones
  average: number
}

export function gambleRows (names: readonly string[], base: string, listings: readonly PriceListing[]): GambleRow[] {
  return names
    .map(name => ({ name, chaos: uniquePrice(name, base, listings) }))
    .sort((a, b) => (b.chaos ?? -1) - (a.chaos ?? -1) || a.name.localeCompare(b.name))
}

export function gambleSummary (rows: readonly GambleRow[]): GambleSummary | null {
  const prices = rows.map(r => r.chaos).filter((c): c is number => c != null)
  if (rows.length < 2 || !prices.length) return null
  return {
    total: rows.length,
    priced: prices.length,
    worst: Math.min(...prices),
    best: Math.max(...prices),
    average: prices.reduce((a, b) => a + b, 0) / prices.length
  }
}
