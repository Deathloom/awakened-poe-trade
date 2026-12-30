// Deathloom fork (17 Dec 2026): one plain line at the top of every price check
// that says what the item is worth, PoE1 and PoE2, bulk and normal listings.
// Pure functions, no Vue, no imports, so tests/run.mjs can check them alone.
import { wholeNumber } from '../../format/numbers'

export interface Headline {
  /** "About 1 chaos each" */
  text: string
  /** How the figure was worked out, for the line under it and its tooltip. */
  detail: string
  /** Currency id for the icon: chaos, exalted or divine. */
  currency: string
  /** 100 ideas #13, #14: the middle price in divines, when the divine rate is known. */
  divs?: number
}

const WORDS: Record<string, string> = {
  chaos: 'chaos',
  c: 'chaos',
  exalted: 'exalted',
  ex: 'exalted',
  exalt: 'exalted',
  divine: 'divine',
  div: 'divine'
}

/** Currency named in words: "chaos", "exalted", "divine". */
export function currencyWord (id: string): string {
  return WORDS[id] ?? id
}

/** 1240 -> "1,240", 12.4 -> "12", 1.25 -> "1.3", 0.0417 -> "0.042". */
export function fmtAmount (n: number): string {
  if (!(n > 0)) return '0'
  if (n >= 10) return wholeNumber(n)
  if (n >= 1) return String(Math.round(n * 10) / 10)
  return String(Number(n.toPrecision(2)))
}

function median (values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export interface BulkOffer {
  exchangeAmount: number
  itemAmount: number
  isMine?: boolean
}

/** How many of the cheapest sellers the bulk figure is taken from. */
export const BULK_TAKE = 5

/**
 * Bulk exchange: the middle price of the cheapest few sellers (your own
 * listings left out), in the currency the table shows.
 */
export function bulkHeadline (offers: ReadonlyArray<BulkOffer | undefined>, currency: string): Headline | null {
  const each = offers
    .filter((o): o is BulkOffer => o != null && !o.isMine && o.exchangeAmount > 0 && o.itemAmount > 0)
    .map(o => o.exchangeAmount / o.itemAmount)
    .sort((a, b) => a - b)
    .slice(0, BULK_TAKE)
  if (!each.length) return null
  const word = currencyWord(currency)
  const mid = median(each)
  let text = `About ${fmtAmount(mid)} ${word} each`
  if (mid < 1) text += ` (about ${fmtAmount(1 / mid)} for 1 ${word})`
  const who = each.length === 1
    ? `Price of the only seller who takes ${word}.`
    : `Middle price of the ${each.length} cheapest sellers who take ${word}.`
  const range = each.length > 1 && each[0] !== each[each.length - 1]
    ? ` They ask ${fmtAmount(each[0])} to ${fmtAmount(each[each.length - 1])} ${word} each.`
    : ''
  return { text, detail: `${who}${range}`, currency }
}

export interface SpreadValues {
  low: number
  mid: number
  high: number
  count: number
}

/**
 * Normal listings: the middle of the cheapest listings at poe.ninja's rate
 * (the spread that the table already works out), named in words. Shown in
 * divine once it reaches about one divine, as the table does.
 */
export function listingHeadline (s: SpreadValues | null, divineRate: number | undefined, base: string): Headline | null {
  if (!s || !(s.mid > 0)) return null
  const inDiv = divineRate != null && divineRate > 0 && s.mid >= divineRate * 0.95
  const conv = (v: number) => inDiv ? v / divineRate! : v
  const currency = inDiv ? 'divine' : (WORDS[base] ?? base)
  const word = currencyWord(currency)
  const low = fmtAmount(conv(s.low))
  const high = fmtAmount(conv(s.high))
  const range = low === high ? `all ask about ${low} ${word}` : `they ask ${low} to ${high} ${word}`
  return {
    text: `About ${fmtAmount(conv(s.mid))} ${word}`,
    detail: `Middle price of the ${s.count} cheapest listings, likely bait left out; ${range}.`,
    currency,
    divs: divineRate != null && divineRate > 0 ? s.mid / divineRate : undefined
  }
}

// ---- 22 Dec ideas #2: price ladder for selling ------------------------------------
// Three list prices from the same spread: a quick sale just under the cheapest
// listing, a fair price at the middle, a patient price at the top of the cheapest
// listings. Each comes with the ~price note to paste into the item's note.
export interface LadderStep { label: string, text: string, note: string, hint: string }

// 100 ideas #11: list prices buyers search for. Divines: tenths under 2, halves from 2;
// other currency: tenths under 1 (100 ideas L1: a 0.3 chaos item no longer lists at 1),
// whole numbers under 20, fives under 200, tens from 200. Quick sale rounds
// down (stays under the cheapest), patient rounds up, fair to the nearest.
export function cleanListPrice (n: number, inDiv: boolean, mode: 'down' | 'near' | 'up'): number {
  if (!(n > 0)) return n
  const step = inDiv ? (n < 2 ? 0.1 : 0.5) : (n < 1 ? 0.1 : n < 20 ? 1 : n < 200 ? 5 : 10)
  const f = mode === 'down' ? Math.floor : mode === 'up' ? Math.ceil : Math.round
  const v = f(Math.round((n / step) * 1e6) / 1e6) * step
  const min = 0.1
  return Math.max(min, Math.round(v * 10) / 10)
}

export function sellLadder (s: SpreadValues | null, divineRate: number | undefined, base: string): LadderStep[] {
  if (!s || !(s.mid > 0) || !(s.low > 0) || s.count < 3) return []
  const steps: Array<[string, number, string]> = [
    ['Quick sale', s.low * 0.95, 'just under the cheapest listing'],
    ['Fair', s.mid, 'the middle of the cheapest listings'],
    ['Patient', Math.max(s.high, s.mid), 'the top of the cheapest listings; sells slower']
  ]
  const MODE = ['down', 'near', 'up'] as const
  return steps.map(([label, v, hint], i) => {
    const inDiv = divineRate != null && divineRate > 0 && v >= divineRate * 0.95
    const word = inDiv ? 'divine' : currencyWord(WORDS[base] ?? base)
    const n = cleanListPrice(inDiv ? v / divineRate! : v, inDiv, MODE[i])
    return { label, text: `${fmtAmount(n)} ${word}`, note: `~price ${n} ${word}`, hint }
  })
}

// ---- 100 ideas C10 (30 Dec 2026): second opinion from poe.ninja ----------------------------
// When the listings' middle price and poe.ninja's differ by half or more, one line says so and
// which side to doubt. Both in divine.
export function secondOpinion (listingDivs: number | undefined, ninjaDivs: number | undefined): string | null {
  if (!(listingDivs! > 0) || !(ninjaDivs! > 0)) return null
  const ratio = listingDivs! / ninjaDivs!
  if (ratio >= 0.5 && ratio <= 1.5) return null
  const ninja = ninjaDivs! >= 1 ? `${fmtAmount(ninjaDivs!)} divine` : 'under 1 divine'
  return ratio < 0.5
    ? `poe.ninja says about ${ninja}. The listings ask far less: some may be bait from sellers who won't sell, or the price has just dropped.`
    : `poe.ninja says about ${ninja}. The listings ask far more: few people sell it right now, or poe.ninja hasn't caught up yet.`
}
