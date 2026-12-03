// Deathloom fork (W14): saved trade searches. Name a trade site search (or bulk
// exchange) page in the Trade site tab and open it again in one click. Only the
// rebuilt link (parseTradeLink) is kept, per game, in this PC's storage.
// Pure apart from localStorage (tested in tests/trade-saved.test.mjs).
import { gameKey } from '../game-storage'
import { parseTradeLink } from './trade-links'

export interface SavedTrade { name: string, url: string, league: string, at: number }
export const TRADE_SAVED_KEY = 'deathloom.trade-saved.v1'
export const MAX_SAVED_TRADES = 50

export function readSavedTrades (raw: string | null): SavedTrade[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    if (!Array.isArray(v)) return []
    return v.flatMap((s: unknown): SavedTrade[] => {
      if (!s || typeof s !== 'object') return []
      const o = s as Record<string, unknown>
      const link = typeof o.url === 'string' ? parseTradeLink(o.url) : null
      if (!link || typeof o.name !== 'string' || !o.name.trim()) return []
      return [{ name: o.name.trim().slice(0, 60), url: link.url, league: link.league, at: typeof o.at === 'number' ? o.at : 0 }]
    }).slice(0, MAX_SAVED_TRADES)
  } catch { return [] }
}

// null: not a saved-able page (a search or exchange with its id)
export function addSavedTrade (list: SavedTrade[], name: string, url: string, now = Date.now()): SavedTrade[] | null {
  const link = parseTradeLink(url)
  if (!link) return null
  const entry = { name: name.trim().slice(0, 60) || `${link.kind === 'exchange' ? 'Exchange' : 'Search'} ${link.id}`, url: link.url, league: link.league, at: now }
  return [entry, ...list.filter(s => s.url !== link.url)].slice(0, MAX_SAVED_TRADES)
}

export function loadSavedTrades (): SavedTrade[] {
  try { return readSavedTrades(localStorage.getItem(gameKey(TRADE_SAVED_KEY))) } catch { return [] }
}
export function storeSavedTrades (list: SavedTrade[]) {
  try { localStorage.setItem(gameKey(TRADE_SAVED_KEY), JSON.stringify(list)) } catch {}
}
