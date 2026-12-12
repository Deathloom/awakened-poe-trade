// Deathloom fork (backlog W17): the trade list's summary and link for Copy for Claude,
// read from the TradeListing component (PoE1 and PoE2 have the same fields).
import type { ClaudeTrade } from './claude-link'

interface TradeListingLike {
  list?: { total: number, inexact?: boolean } | null
  spread?: { low: string, mid: string, high: string } | null
  liquid?: { label: string } | null
  makeTradeLink?: () => string
}

export function tradeOf (service: unknown, api: 'trade' | 'bulk'): ClaudeTrade | null {
  const s = service as TradeListingLike | null
  if (api !== 'trade' || !s?.list) return null
  return {
    matched: s.list.total,
    inexact: s.list.inexact,
    low: s.spread?.low,
    mid: s.spread?.mid,
    high: s.spread?.high,
    liquidity: s.liquid?.label
  }
}

// the search's own link once it ran, else the one the filters would make
export function linkOf (service: unknown, api: 'trade' | 'bulk', fallback: () => string): string | null {
  if (api !== 'trade') return null
  const s = service as TradeListingLike | null
  try { return (s?.list && s.makeTradeLink?.()) || fallback() } catch { return null }
}
