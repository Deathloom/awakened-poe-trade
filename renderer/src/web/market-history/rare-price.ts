// Deathloom fork (Q20): price a build's rare in Market → Shopping. One trade search
// plus one fetch of the 10 cheapest listings, only when you click Price, through the
// same rate limiter as the price check (GGG's normal limits, nothing in the background).
// N1 (30 Nov 2026): PoE2 too (PoB-PoE2 items through the PoE2 price check's filters,
// trade2 search, prices in exalted). Also used by Build progress → Upgrade finder.
import { AppConfig } from '@/web/Config'
import { tradeQueryFor, tradeSiteUrl } from '@/web/pob/gear-actions'
import { requestTradeResultList, requestResults } from '@/web/price-check/trade/pathofexile-trade'
import * as poe2Trade from '@/poe2/web/price-check/trade/pathofexile-trade'
import { poe2GearTradeRequest } from '@/web/pob/poe2-gear-trade'
import { loadPoe2Data } from '@/web/price-check/poe2-data'
import { useLeagues } from '@/web/background/Leagues'
import { tradeSitePages } from '@/web/desktop/trade-links'
import { rareEstimate, TRADE_CURRENCY_NAMES, type RareEstimate } from './market-tools'

export interface RarePrice extends RareEstimate {
  // listings found in total
  total: number
  url: string
  at: number
}

// in memory, per game and item text: a second click within 15 minutes doesn't search again
const memo = new Map<string, RarePrice>()
const TTL = 15 * 60_000

const memoKey = (text: string) => `${AppConfig().game === 'poe2' ? 'poe2' : 'poe1'}|${text}`
export function cachedRarePrice (text: string): RarePrice | null {
  const hit = memo.get(memoKey(text))
  return hit && Date.now() - hit.at < TTL ? hit : null
}

// prices: divine = chaos per divine (PoE2: exalted per divine); item = poe.ninja price
// of a currency by name, in the same unit. The estimate is in that unit too.
export async function priceRare (text: string, prices: { divine: number | undefined, item: (name: string) => number | null }): Promise<RarePrice | string> {
  const hit = cachedRarePrice(text)
  if (hit) return hit
  if (AppConfig().game === 'poe2') return await priceRarePoe2(text, prices)
  const q = tradeQueryFor(text, 'similar')
  if (typeof q === 'string') return q
  try {
    const search = await requestTradeResultList(q.query, q.league)
    const url = tradeSiteUrl(q.query, q.league, search.id)
    if (!search.result.length) return 'No listings like this one right now. Try Trade and untick some mods.'
    const listings = await requestResults(search.id, search.result.slice(0, 10), { accountName: AppConfig().accountName })
    const est = rareEstimate(listings.map(l => ({ amount: l.priceAmount, currency: l.priceCurrency })), (c) => {
      if (c === 'chaos') return 1
      if (c === 'divine') return prices.divine ?? null
      const name = TRADE_CURRENCY_NAMES[c]
      return name ? prices.item(name) : null
    })
    if (!est) return 'The cheapest listings have no price in chaos or divine. Use Trade to look.'
    const res: RarePrice = { ...est, total: search.total, url, at: Date.now() }
    memo.set(memoKey(text), res)
    return res
  } catch (e) {
    return `Trade site: ${(e as Error).message}`
  }
}

// PoE2 names its currency on trade2 differently; exalted is the unit
const POE2_CURRENCY_NAMES: Record<string, string> = {
  chaos: 'Chaos Orb',
  regal: 'Regal Orb',
  annul: 'Orb of Annulment',
  vaal: 'Vaal Orb',
  alch: 'Orb of Alchemy',
  aug: 'Orb of Augmentation',
  transmute: 'Orb of Transmutation',
  chance: 'Orb of Chance',
  mirror: 'Mirror of Kalandra'
}

async function priceRarePoe2 (text: string, prices: { divine: number | undefined, item: (name: string) => number | null }): Promise<RarePrice | string> {
  const league = useLeagues().selectedId.value
  if (!league) return 'Pick a league first (price check window title).'
  try {
    await loadPoe2Data()
  } catch {
    return "PoE2 item data didn't load. Try again in a minute."
  }
  const r = poe2GearTradeRequest(text, 'similar', league)
  if (typeof r === 'string') return r
  try {
    const search = await poe2Trade.requestTradeResultList(r.query, league)
    const url = `${tradeSitePages('poe2', league).search}/${search.id}`
    if (!search.result.length) return 'No listings like this one right now. Try Trade and untick some mods.'
    const listings = await poe2Trade.requestResults(search.id, search.result.slice(0, 10), { accountName: AppConfig().accountName })
    const est = rareEstimate(listings.map(l => ({ amount: l.priceAmount, currency: l.priceCurrency })), (c) => {
      if (c === 'exalted') return 1
      if (c === 'divine') return prices.divine ?? null
      const name = POE2_CURRENCY_NAMES[c]
      return name ? prices.item(name) : null
    })
    if (!est) return 'The cheapest listings have no price in exalted or divine. Use Trade to look.'
    const res: RarePrice = { ...est, total: search.total, url, at: Date.now() }
    memo.set(memoKey(text), res)
    return res
  } catch (e) {
    return `Trade site: ${(e as Error).message}`
  }
}
