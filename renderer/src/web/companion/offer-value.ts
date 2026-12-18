// Deathloom fork (ideas 11 and 12): whisper offers by what they're worth.
// The price in a whisper ("3 divine") turned into the game's base currency
// (chaos in PoE1, exalted in PoE2) with poe.ninja's rates, so incoming offers can
// be sorted by value, and a chip says whether the offer is above or below
// poe.ninja's price for the item and what you sold the same item for before.
// Pure (tested in tests/offer-value.test.mjs); the panel passes the price lookups in.
import { parsePrice, itemQty, soldStats } from './sold-history'
import type { TradeEntry } from './ledger'
import { currencyItemName } from '../ui/item-icon-logic'

// name of a currency item -> its value in the base currency, or undefined when unknown
export type RateOf = (currencyName: string) => number | undefined

export function currencyName (short: string): string | undefined {
  return currencyItemName(short)
}

// the whole offer in the base currency ("3 divine" with divine = 200 chaos -> 600)
export function offerValue (price: string, base: string, rateOf: RateOf): number | undefined {
  const p = parsePrice(price)
  if (!p) return undefined
  const name = currencyName(p.currency)
  if (!name) return undefined
  if (name === base) return p.amount
  const rate = rateOf(name)
  return rate && rate > 0 ? p.amount * rate : undefined
}

// incoming offers first, worth most first; offers with no known value after them
// by arrival; your own whispers to sellers last, newest first
export function sortOffers<T extends TradeEntry> (list: T[], valueOf: (t: T) => number | undefined): T[] {
  const rank = (t: T) => t.direction === 'from' ? (valueOf(t) !== undefined ? 0 : 1) : 2
  return list.slice().sort((a, b) => {
    const ra = rank(a); const rb = rank(b)
    if (ra !== rb) return ra - rb
    if (ra === 0) {
      const d = (valueOf(b) ?? 0) - (valueOf(a) ?? 0)
      if (d) return d
    }
    return b.at - a.at
  })
}

export type Fairness = 'above' | 'fair' | 'below'

export interface OfferCheck {
  // offer against poe.ninja's price for the item (undefined when either is unknown)
  market?: { fairness: Fairness, ratio: number }
  // what you sold the same item for before, as text
  sold?: string
}

// within 15 % of poe.ninja counts as fair
export function fairness (ratio: number): Fairness {
  return ratio > 1.15 ? 'above' : ratio < 0.85 ? 'below' : 'fair'
}

// offer: base-currency value of the whole whisper; marketEach: poe.ninja price of one item
export function checkOffer (t: TradeEntry, offer: number | undefined, marketEach: number | undefined, ledger: TradeEntry[]): OfferCheck {
  const out: OfferCheck = {}
  if (offer !== undefined && marketEach && marketEach > 0) {
    const ratio = offer / (marketEach * itemQty(t.item))
    out.market = { fairness: fairness(ratio), ratio: Math.round(ratio * 100) / 100 }
  }
  const name = t.item.replace(/^\d+\s+/, '')
  const s = soldStats(ledger, name)
  if (s) out.sold = `you sold ${s.count === 1 ? 'one' : s.count} for ${s.median} ${s.currency}${s.count > 1 ? ' each' : ''}`
  return out
}

export function fairnessText (c: OfferCheck['market']): string {
  if (!c) return ''
  const pct = Math.round(Math.abs(c.ratio - 1) * 100)
  return c.fairness === 'fair' ? 'about poe.ninja price' : c.fairness === 'above' ? `${pct}% above poe.ninja` : `${pct}% below poe.ninja`
}

// names to look the whispered item up by on poe.ninja: the full name first, then
// shorter ones ("Headhunter Leather Belt" -> "Headhunter Leather", "Headhunter"),
// without a bulk count or a level/quality note in brackets
export function nameCandidates (item: string): string[] {
  const words = item.replace(/^\d+\s+/, '').replace(/\s*\([^)]*\)\s*/g, ' ').trim().split(/\s+/).filter(Boolean)
  const out: string[] = []
  for (let n = words.length; n >= 1; n--) out.push(words.slice(0, n).join(' '))
  return out
}
