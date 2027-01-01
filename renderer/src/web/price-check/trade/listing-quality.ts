// Deathloom fork (W2): listing quality for the price check table, PoE1 and PoE2.
// Idea credit: guybnd/woke-poe-trade (MIT), rewritten here. Pure functions, no Vue,
// no imports, so tests/run.mjs can check them in isolation.
//
// A listing's "value" is its price in the game's base currency (chaos in PoE1,
// exalted/chaos in PoE2) at poe.ninja's rate, or null when it can't be valued.
// Everything here works on listings that are already loaded: no extra trade searches.

export interface QualityListing {
  id: string
  accountName: string
  priceAmount: number
  priceCurrency: string
  /** Instant buyout (PoE1 merchant tab, PoE2 fee listing). */
  instant: boolean
  /** ISO time the trade site indexed the listing. */
  indexedAt?: string
}

export type ValueOf<T> = (listing: T) => number | null

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

export type AgeTone = 'new' | 'day' | 'week' | 'old'

/** Colour band for "listed": under an hour, under a day, under a week, older. */
export function ageTone (indexedAt: string | undefined, now: number): AgeTone | null {
  if (!indexedAt) return null
  const t = Date.parse(indexedAt)
  if (Number.isNaN(t)) return null
  const age = Math.max(0, now - t)
  if (age < HOUR) return 'new'
  if (age < DAY) return 'day'
  if (age <= 7 * DAY) return 'week'
  return 'old'
}

/**
 * Cheapest first by real value. The trade site orders by its own currency ratios,
 * so 150c can land after 1 div when divines are worth more than it assumes.
 * Listings without a value keep the site's order after the valued ones.
 */
export function sortByValue<T> (items: readonly T[], valueOf: ValueOf<T>): T[] {
  const value = items.map(it => valueOf(it) ?? Infinity)
  return items.map((_, i) => i)
    .sort((a, b) => {
      const d = value[a] - value[b]
      return (Number.isNaN(d) || d === 0) ? a - b : d
    })
    .map(i => items[i])
}

/** A listing under this share of the next few listings' median is likely bait. */
export const BAIT_SHARE = 0.5
/** A whisper-only listing under this share of the cheapest instant buyout is likely bait. */
export const UNDERBUY_SHARE = 0.5
const BAIT_LOOKAHEAD = 4

/**
 * Ids of listings that look like price-fixer bait: far under the listings right
 * above them, or (whisper only) far under the cheapest instant buyout. Peels from
 * the bottom, so two bait listings in a row are both caught.
 */
export function findBait<T extends QualityListing> (items: readonly T[], valueOf: ValueOf<T>): Set<string> {
  const valued = sortByValue(items, valueOf)
    .map(l => ({ l, v: valueOf(l) }))
    .filter((x): x is { l: T, v: number } => x.v != null && x.v > 0)
  const bait = new Set<string>()
  const cheapestInstant = valued.find(x => x.l.instant)?.v
  if (cheapestInstant != null) {
    for (const { l, v } of valued) {
      if (!l.instant && v < cheapestInstant * UNDERBUY_SHARE) bait.add(l.id)
    }
  }
  for (let i = 0; i < valued.length; i++) {
    const { l, v } = valued[i]
    if (bait.has(l.id)) continue
    const next = valued.slice(i + 1, i + 1 + BAIT_LOOKAHEAD).map(x => x.v)
    if (next.length < 2) break
    if (v < median(next) * BAIT_SHARE) {
      bait.add(l.id)
      continue
    }
    break // the first listing that isn't bait ends the peel
  }
  return bait
}

/** Price fixer filter (1 Jan 2027, idea C11): listings under this share of the first page's median are hidden. */
export const FIXER_SHARE = 0.5
export const FIXER_PAGE = 20

/**
 * Ids of listings priced under half the median of the first page (the 20 cheapest valued
 * listings loaded), plus the bait findBait already marks. The price check hides them until
 * you press the chip that shows them again. Needs at least 4 valued listings.
 */
export function priceFixers<T extends QualityListing> (items: readonly T[], valueOf: ValueOf<T>, bait: ReadonlySet<string>): Set<string> {
  const valued = sortByValue(items, valueOf)
    .map(l => ({ l, v: valueOf(l) }))
    .filter((x): x is { l: T, v: number } => x.v != null && x.v > 0)
    .slice(0, FIXER_PAGE)
  const out = new Set<string>([...bait])
  if (valued.length < 4) return out
  const mid = median(valued.map(x => x.v))
  for (const { l, v } of valued) if (v < mid * FIXER_SHARE) out.add(l.id)
  return out
}

export interface PriceSpread {
  low: number
  mid: number
  high: number
  /** How many listings the spread is taken from. */
  count: number
}

const SPREAD_TAKE = 10
const SPREAD_MIN = 3

/**
 * Low / ≈ / High from the cheapest loaded listings that aren't bait:
 * cheapest, median and dearest of the cheapest 10. Null under 3 valued listings.
 */
export function priceSpread<T extends QualityListing> (items: readonly T[], valueOf: ValueOf<T>, bait: ReadonlySet<string>): PriceSpread | null {
  const values = items
    .filter(l => !bait.has(l.id))
    .map(valueOf)
    .filter((v): v is number => v != null && v > 0)
    .sort((a, b) => a - b)
    .slice(0, SPREAD_TAKE)
  if (values.length < SPREAD_MIN) return null
  return { low: values[0], mid: median(values), high: values[values.length - 1], count: values.length }
}

export type CurrencyView = 'all' | 'base' | 'divine'

/** The currency chip: all listings, only the base currency, only divines. */
export function nextCurrencyView (view: CurrencyView): CurrencyView {
  return view === 'all' ? 'base' : view === 'base' ? 'divine' : 'all'
}

export function inCurrencyView (listing: QualityListing, view: CurrencyView, baseCurrency: string): boolean {
  if (view === 'all') return true
  if (view === 'divine') return listing.priceCurrency === 'divine'
  return listing.priceCurrency === baseCurrency
}

/**
 * Sellers with more than one row in the list and how many rows they have, for
 * the same-seller badge and highlight. The trade list already folds a seller's
 * listings at the same price into one row (×N), so this is about the same
 * seller at different prices.
 */
export function repeatSellers (items: ReadonlyArray<{ accountName: string } | undefined>): Map<string, number> {
  const rows = new Map<string, number>()
  for (const it of items) {
    if (it) rows.set(it.accountName, (rows.get(it.accountName) ?? 0) + 1)
  }
  for (const [name, n] of rows) {
    if (n < 2) rows.delete(name)
  }
  return rows
}

/** "12c", "1.4 div": base value shown in divines once it reaches one divine. */
export function formatValue (value: number, divineRate: number | undefined, baseAbbrev: string): string {
  if (divineRate && value >= divineRate * 0.95) {
    const div = value / divineRate
    return `${div >= 10 ? Math.round(div) : Math.round(div * 10) / 10} div`
  }
  return `${value >= 10 ? Math.round(value) : Math.round(value * 10) / 10}${baseAbbrev}`
}

function median (sorted: number[]): number {
  const s = [...sorted].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

// Deathloom fork (backlog #28): liquidity chip. Few matching listings, or listings
// that have sat for a week or more, mean a slow sell at this price. Only the
// search's own total and the loaded listings are used: no extra trade search.
export type LiquidityLevel = 'thin' | 'few' | 'stale'

export interface Liquidity {
  level: LiquidityLevel
  label: string
  title: string
}

export const THIN_MAX = 5
export const FEW_MAX = 15
const STALE_TOTAL_MAX = 40
const STALE_MIN_DATED = 4
const STALE_SHARE = 0.7

export function liquidity (opts: {
  total: number
  inexact?: boolean
  offline?: boolean
  items: ReadonlyArray<Pick<QualityListing, 'indexedAt'> | undefined>
  now: number
}): Liquidity | null {
  const { total, inexact, offline, items, now } = opts
  if (!(total > 0) || inexact) return null
  const scope = offline
    ? ' Offline sellers are counted too, so fewer are there to trade now.'
    : ''
  const note = ' Counts only listings that match this search: fewer filters show the wider market.'
  if (total <= THIN_MAX) {
    return {
      level: 'thin',
      label: 'Thin market, slow sell',
      title: `Only ${total} listing${total === 1 ? '' : 's'} match. Expect to wait for a buyer, and treat the price as a rough guide.${scope}${note}`
    }
  }
  if (total <= FEW_MAX) {
    return {
      level: 'few',
      label: 'Few listings',
      title: `${total} listings match. It may take a while to sell; a little under the cheapest real listing sells faster.${scope}${note}`
    }
  }
  if (total <= STALE_TOTAL_MAX) {
    let dated = 0; let old = 0
    for (const it of items) {
      if (!it?.indexedAt) continue
      const tone = ageTone(it.indexedAt, now)
      if (!tone) continue
      dated++
      if (tone === 'old') old++
    }
    if (dated >= STALE_MIN_DATED && old / dated >= STALE_SHARE) {
      return {
        level: 'stale',
        label: 'Slow sell, old listings',
        title: `${old} of the ${dated} loaded listings have sat for over a week, so they are not selling at these prices.${scope}`
      }
    }
  }
  return null
}
