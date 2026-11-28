// Deathloom fork: market search without price-checking an item first.
//
// GGG rules (checked 14 Nov 2026): same trade site API Awakened PoE Trade has
// always used for price checks, same rate limiter, no login and no cookies.
// Results only; buying stays manual: Whisper sends GGG's own whisper text and
// Hideout sends one /hideout command, each one chat message per click. Instant
// buyout ("Travel to Hideout") needs your trade site sign-in, so it opens in
// the Trade site tab where you click GGG's own button.

import { DateTime } from 'luxon'
import { Host } from '@/web/background/IPC'
import { ITEMS_ITERATOR, type BaseType } from '@/assets/data'
import { ITEMS_ITERATOR as POE2_ITEMS_ITERATOR } from '@/poe2/assets/data'
import { RateLimiter } from '@/web/price-check/trade/RateLimiter'
import {
  getTradeEndpoint, adjustRateLimits, RATE_LIMIT_RULES, preventQueueCreation,
  type TradeResponse, type Account
} from '@/web/price-check/trade/common'
import { RateLimiter as Poe2RateLimiter } from '@/poe2/web/price-check/trade/RateLimiter'
import {
  adjustRateLimits as poe2AdjustRateLimits, RATE_LIMIT_RULES as POE2_RATE_LIMIT_RULES,
  preventQueueCreation as poe2PreventQueueCreation
} from '@/poe2/web/price-check/trade/common'

// Deathloom fork (PoE2 parity P1): PoE2 searches the trade2 API with the same
// rate limiter the PoE2 price check uses; PoE1 is unchanged.
export type MarketGame = 'poe1' | 'poe2'

type Limits = typeof RATE_LIMIT_RULES
interface TradeApi {
  api: string
  wait: (rules: Limits['SEARCH']) => Promise<void>
  adjust: (rules: Limits['SEARCH'], headers: Headers) => void
  noQueue: (want: Array<{ count: number, limiters: Limits['SEARCH'] }>) => void
  rules: Limits
}

function tradeApi (game: MarketGame): TradeApi {
  return game === 'poe2'
    ? {
        api: 'trade2',
        wait: (r) => Poe2RateLimiter.waitMulti(r as never),
        adjust: (r, h) => { poe2AdjustRateLimits(r as never, h) },
        noQueue: (w) => { poe2PreventQueueCreation(w as never) },
        rules: POE2_RATE_LIMIT_RULES as unknown as Limits
      }
    : {
        api: 'trade',
        wait: (r) => RateLimiter.waitMulti(r),
        adjust: (r, h) => { adjustRateLimits(r, h) },
        noQueue: (w) => { preventQueueCreation(w) },
        rules: RATE_LIMIT_RULES
      }
}

export type ListingStatus = 'online' | 'securable' | 'available' | 'any'

// what the search box lists (PoE1 or PoE2 item data)
export type MarketItem = Pick<BaseType, 'name' | 'refName' | 'namespace' | 'icon'> & { unique?: { base: string } }

export type MaxCurrency = 'chaos' | 'divine' | 'exalted'

// PoE2's trade2 site prices in exalted orbs, PoE1's in chaos
export const MAX_CURRENCIES: Record<MarketGame, MaxCurrency[]> = {
  poe1: ['chaos', 'divine'],
  poe2: ['exalted', 'divine', 'chaos']
}

export interface MarketQuery {
  item: Pick<BaseType, 'name' | 'refName' | 'namespace' | 'icon'> & { base?: string }
  status: ListingStatus
  maxPrice?: number
  maxCurrency: MaxCurrency
}

export interface MarketListing {
  id: string
  name: string
  typeLine: string
  icon?: string
  ilvl?: number
  corrupted: boolean
  priceAmount?: number
  priceCurrency?: string
  indexed: string
  relativeDate: string
  ign: string
  accountName: string
  status: 'online' | 'afk' | 'offline'
  // GGG's own whisper text (missing on instant buyout listings)
  whisper?: string
  // instant buyout: travel to the seller's hideout from the trade site
  instantBuyout: boolean
  mods: string[]
}

export interface MarketResult {
  queryId: string
  total: number
  listings: MarketListing[]
  // ids of the listings not fetched yet (GGG returns up to 100 per search)
  rest: string[]
  url: string
}

// Item names for the search box: uniques, base types, gems, cards …
export function findMarketItems (search: string, max = 12, game: MarketGame = 'poe1'): MarketItem[] {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length || search.trim().length < 3) return []
  const longest = [...words].sort((a, b) => b.length - a.length)[0]
  const seen = new Set<string>()
  const out: MarketItem[] = []
  const iterate: (probe: string) => Iterable<MarketItem> = game === 'poe2' ? POE2_ITEMS_ITERATOR : ITEMS_ITERATOR
  const firstLetter = longest[0].toUpperCase() + longest.slice(1)
  for (const probe of [firstLetter, longest]) {
    for (const item of iterate(probe)) {
      if (item.namespace === 'AREA' || item.namespace === 'MERCENARY_BUILD') continue
      const lc = item.name.toLowerCase()
      if (!words.every(w => lc.includes(w))) continue
      const key = `${item.namespace}:${item.refName}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(item)
      if (out.length >= max * 3) break
    }
  }
  // exact and "starts with" first, then shorter names
  const lcSearch = search.trim().toLowerCase()
  out.sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length)
  function rank (it: MarketItem) {
    const lc = it.name.toLowerCase()
    return lc === lcSearch ? 0 : lc.startsWith(lcSearch) ? 1 : 2
  }
  return out.slice(0, max)
}

export function buildTradeQuery (q: MarketQuery) {
  const query: Record<string, unknown> = {
    status: { option: q.status },
    stats: [{ type: 'and', filters: [] }],
    filters: {} as Record<string, unknown>
  }
  if (q.item.namespace === 'UNIQUE') {
    query.name = q.item.refName
    if (q.item.base) query.type = q.item.base
  } else {
    query.type = q.item.refName
    if (q.item.namespace === 'ITEM' || q.item.namespace === 'GEM') {
      (query.filters as Record<string, unknown>).type_filters = { filters: { rarity: { option: 'nonunique' } } }
    }
  }
  if (q.maxPrice != null && q.maxPrice > 0) {
    (query.filters as Record<string, unknown>).trade_filters = {
      filters: { price: { max: q.maxPrice, option: q.maxCurrency } }
    }
  }
  return { query, sort: { price: 'asc' } }
}

export function tradeSiteUrl (league: string, body: unknown, queryId?: string, game: MarketGame = 'poe1'): string {
  const base = game === 'poe2'
    ? `https://${getTradeEndpoint()}/trade2/search/poe2/${encodeURIComponent(league)}`
    : `https://${getTradeEndpoint()}/trade/search/${encodeURIComponent(league)}`
  return queryId ? `${base}/${queryId}` : `${base}?q=${encodeURIComponent(JSON.stringify(body))}`
}

interface SearchResponse { id: string, result: string[], total: number }

interface FetchResult {
  id: string
  item: {
    name?: string
    typeLine?: string
    baseType?: string
    icon?: string
    ilvl?: number
    corrupted?: boolean
    implicitMods?: string[]
    explicitMods?: string[]
    craftedMods?: string[]
    fracturedMods?: string[]
    enchantMods?: string[]
  }
  listing: {
    indexed: string
    whisper?: string
    hideout_token?: string
    fee?: number
    price?: { amount: number, currency: string }
    account: Account
  }
}

const PAGE = 10

export async function searchMarket (q: MarketQuery, league: string, game: MarketGame = 'poe1'): Promise<MarketResult> {
  const body = buildTradeQuery(q)
  const t = tradeApi(game)
  t.noQueue([
    { count: 1, limiters: t.rules.SEARCH },
    { count: 1, limiters: t.rules.FETCH }
  ])
  await t.wait(t.rules.SEARCH)
  const res = await Host.proxy(`${getTradeEndpoint()}/api/${t.api}/search/${encodeURIComponent(league)}`, {
    method: 'POST',
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  t.adjust(t.rules.SEARCH, res.headers)
  const data = await res.json() as TradeResponse<SearchResponse>
  if (data.error) throw new Error(data.error.message)

  const listings = data.result.length ? await fetchListings(data.id, data.result.slice(0, PAGE), game) : []
  return { queryId: data.id, total: data.total, listings, rest: data.result.slice(PAGE), url: tradeSiteUrl(league, body, data.id, game) }
}

// next page of the same search (each page = one fetch request, rate-limited)
export async function moreListings (queryId: string, ids: string[], game: MarketGame = 'poe1'): Promise<MarketListing[]> {
  const t = tradeApi(game)
  t.noQueue([{ count: 1, limiters: t.rules.FETCH }])
  return await fetchListings(queryId, ids.slice(0, PAGE), game)
}

async function fetchListings (queryId: string, ids: string[], game: MarketGame): Promise<MarketListing[]> {
  const t = tradeApi(game)
  await t.wait(t.rules.FETCH)
  const res = await Host.proxy(`${getTradeEndpoint()}/api/${t.api}/fetch/${ids.join(',')}?query=${queryId}`)
  t.adjust(t.rules.FETCH, res.headers)
  const data = await res.json() as TradeResponse<{ result: Array<FetchResult | null> }>
  if (data.error) throw new Error(data.error.message)
  const out: MarketListing[] = []
  for (const r of data.result) {
    if (r == null) continue
    // one odd listing shouldn't break the whole page
    try { out.push(toListing(r)) } catch (e) { console.warn('[market-search] listing skipped', r.id, e) }
  }
  return out
}

function str (v: unknown): string {
  return typeof v === 'string' ? v : ''
}

export function toListing (r: FetchResult): MarketListing {
  const acc = r.listing.account
  const instant = r.listing.hideout_token != null || r.listing.fee != null
  return {
    id: r.id,
    name: str(r.item.name),
    typeLine: str(r.item.typeLine) || str(r.item.baseType),
    icon: r.item.icon,
    ilvl: r.item.ilvl,
    corrupted: r.item.corrupted === true,
    priceAmount: r.listing.price?.amount,
    priceCurrency: r.listing.price?.currency,
    indexed: r.listing.indexed,
    relativeDate: (typeof r.listing.indexed === 'string' ? DateTime.fromISO(r.listing.indexed).toRelative({ style: 'short' }) : null) ?? '',
    ign: str(acc?.lastCharacterName),
    accountName: str(acc?.name),
    status: instant ? 'online' : acc?.online ? (acc.online.status === 'afk' ? 'afk' : 'online') : 'offline',
    whisper: typeof r.listing.whisper === 'string' && r.listing.whisper.startsWith('@') ? r.listing.whisper : undefined,
    instantBuyout: instant,
    mods: [
      r.item.enchantMods, r.item.implicitMods, r.item.fracturedMods, r.item.explicitMods, r.item.craftedMods
    ].flatMap(list => Array.isArray(list) ? list : [])
      // mod lines are text; anything else (newer API objects) is left out
      .filter((m): m is string => typeof m === 'string')
      .map(m => m.replace(/\[([^|\]]+\|)?([^\]]+)\]/g, '$2'))
  }
}

// One chat command per click (GGG's macro rule). Whisper = GGG's own text.
export function whisperText (l: MarketListing): string | undefined {
  return l.whisper?.split('\n')[0]
}

export function hideoutCommand (l: MarketListing): string | undefined {
  return /^[^\s@/]+$/.test(l.ign) ? `/hideout ${l.ign}` : undefined
}
