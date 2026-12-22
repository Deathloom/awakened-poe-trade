// Deathloom fork (N15): sell advice from your own ledger. What items like this one
// actually sold for in your trades (Trade → Whispers and ledger), so you can list at
// a price that sold before. Only the ledger in this PC's storage; nothing is sent.
// Pure (tested in tests/sold-history.test.mjs).
import type { TradeEntry } from './ledger'

export interface SoldStat {
  count: number
  // the currency most of these sales were in (chaos, divine, exalted…)
  currency: string
  // per item, in that currency
  median: number
  low: number
  high: number
  lastAt: number
}

// lower case, letters/digits/apostrophes, single spaces
function norm (s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

// "1.5 divine" -> { amount, currency }; currency names shortened ("chaos orb" -> "chaos")
export function parsePrice (price: string): { amount: number, currency: string } | null {
  const m = price.trim().match(/^([\d.,]+)\s+(.+)$/)
  if (!m) return null
  const amount = Number(m[1].replace(',', '.'))
  if (!Number.isFinite(amount) || amount <= 0) return null
  const currency = norm(m[2]).replace(/\s+orbs?$/, '').replace(/^divines?$/, 'divine').replace(/^exalted$|^exalts?$/, 'exalted')
  return currency ? { amount, currency } : null
}

// "10 Chaos Orb" in a bulk whisper: 10 of them (else 1)
export function itemQty (item: string): number {
  const m = item.trim().match(/^(\d+)\s+\D/)
  const n = m ? Number(m[1]) : 1
  return n > 0 && n < 100000 ? n : 1
}

// your sales (someone bought from you) whose item text names `name` as whole words
export function soldStats (ledger: TradeEntry[], name: string): SoldStat | null {
  return tradeStats(ledger, name, 'from')
}

// 100 ideas #15: what you paid for it (your buys) in the last BOUGHT_RECENT_MS
export const BOUGHT_RECENT_MS = 30 * 24 * 60 * 60 * 1000
export function boughtStats (ledger: TradeEntry[], name: string, now: number): SoldStat | null {
  return tradeStats(ledger, name, 'to', now - BOUGHT_RECENT_MS)
}
export function boughtText (s: SoldStat): string {
  const range = s.low !== s.high ? ` (${s.low}–${s.high})` : ''
  return s.count === 1
    ? `You paid ${s.median} ${s.currency} each last time`
    : `You paid ${s.median} ${s.currency} each in your last ${s.count} buys (middle price)${range}`
}

function tradeStats (ledger: TradeEntry[], name: string, direction: 'from' | 'to', since = 0): SoldStat | null {
  const want = norm(name)
  if (want.length < 3) return null
  const byCur = new Map<string, Array<{ each: number, at: number }>>()
  for (const e of ledger) {
    if (e.direction !== direction || typeof e.item !== 'string' || typeof e.price !== 'string') continue
    if (!(e.at >= since)) continue
    if (!` ${norm(e.item)} `.includes(` ${want} `)) continue
    const p = parsePrice(e.price)
    if (!p) continue
    const list = byCur.get(p.currency) ?? []
    list.push({ each: p.amount / itemQty(e.item), at: e.at })
    byCur.set(p.currency, list)
  }
  let best: [string, Array<{ each: number, at: number }>] | null = null
  for (const entry of byCur) if (!best || entry[1].length > best[1].length) best = entry
  if (!best) return null
  const [currency, sales] = best
  const each = sales.map(s => s.each).sort((a, b) => a - b)
  const mid = Math.floor(each.length / 2)
  const median = each.length % 2 ? each[mid] : (each[mid - 1] + each[mid]) / 2
  return {
    count: sales.length,
    currency,
    median: Math.round(median * 100) / 100,
    low: Math.round(each[0] * 100) / 100,
    high: Math.round(each[each.length - 1] * 100) / 100,
    lastAt: Math.max(...sales.map(s => s.at))
  }
}

export function soldText (s: SoldStat): string {
  const range = s.low !== s.high ? ` (${s.low}–${s.high})` : ''
  return s.count === 1
    ? `You sold one for ${s.median} ${s.currency}`
    : `You sold ${s.count} for ${s.median} ${s.currency} each (middle price)${range}`
}
