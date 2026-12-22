// Deathloom fork: build gear panel actions shared by the overlay widget and the
// HUD window. In the HUD they are sent to the overlay, which owns the league
// list and the price check window.

import { Host } from '@/web/background/IPC'
import { openTradeLink } from '@/web/desktop/trade-tab'
import { tradeSitePages, tradeTypeSearchUrl } from '@/web/desktop/trade-links'
import { loadPoe2Data } from '@/web/price-check/poe2-data'
import { poe2GearTradeRequest, poe2TradeCategory } from './poe2-gear-trade'
import { ITEM_BY_REF } from '@/poe2/assets/data'
import { AppConfig } from '@/web/Config'
import { useLeagues } from '@/web/background/Leagues'
import { parseClipboard } from '@/parser'
import { createPresets } from '@/web/price-check/filters/create-presets'
import { createTradeRequest } from '@/web/price-check/trade/pathofexile-trade'
import { getTradeEndpoint } from '@/web/price-check/trade/common'
import type { PriceCheckWidget } from '../overlay/interfaces'
import { clearMiscChoices } from './build-trade-query'

// Deathloom fork (Q20): the trade query for a PoB item text.
//  'exact'   Trade = this base type with all its mods ticked (at least these values)
//  'upgrade' ↑ = any base of the same kind with the same mods
//  'similar' what the price check picks by default (for an estimate)
// Returns the query and league, or an error message.
export type TradeQueryMode = 'exact' | 'upgrade' | 'similar'
export function tradeQueryFor (text: string, mode: TradeQueryMode): { query: ReturnType<typeof createTradeRequest>, league: string } | string {
  const parsed = parseClipboard(text)
  if (parsed.isErr()) {
    return "The overlay couldn't read this item; try the price check button."
  }
  const league = useLeagues().selectedId.value
  if (!league) {
    return 'Pick a league first (price check window title).'
  }
  const widget = AppConfig<PriceCheckWidget>('price-check')!
  const presets = createPresets(parsed.value, {
    league,
    merchantOnly: widget.merchantOnly,
    collapseListings: widget.collapseListings,
    activateStockFilter: widget.activateStockFilter,
    searchStatRange: widget.searchStatRange,
    useEn: AppConfig().useIntlSite,
    currency: widget.defaultCurrency
  })
  const preset = presets.presets.find(p => p.id === presets.active)!
  if (mode !== 'similar') {
    // Deathloom fork (Gerhard 17 Nov 2026): Trade = this base type with all its
    // mods ticked (at least these values); ↑ upgrade = any base of the same kind
    // with the same mods. Before, the mods came through unticked (price check
    // defaults) and Trade searched any wand instead of the item's base.
    const upgrade = mode === 'upgrade'
    if (preset.filters.searchRelaxed) preset.filters.searchRelaxed.disabled = !upgrade
    // uniques: Trade = any copy of this unique; ↑ = the same unique with at least these rolls
    if (parsed.value.rarity !== 'Unique' || upgrade) {
      for (const s of preset.stats) {
        if (s.group || s.hidden || s.not || !s.tradeId.length) continue
        if (s.roll) {
          if (s.roll.isNegated) continue
          s.roll.min = s.roll.value
          s.roll.max = ''
        }
        s.disabled = false
      }
    }
  }
  // Gerhard 19 Dec 2026: Trade and Upgrade leave the Miscellaneous yes/no filters at Any
  const query = createTradeRequest(preset.filters, preset.stats)
  return { query: mode === 'similar' ? query : clearMiscChoices(query), league }
}

// UI review 13 Dec 2026: the league and the query are URL-encoded (a league name with
// spaces, or a query with # or &, broke the link), as market-search/market-api.ts does
export function tradeSiteUrl (query: unknown, league: string, queryId?: string) {
  const base = `https://${getTradeEndpoint()}/trade/search/${encodeURIComponent(league)}`
  return queryId
    ? `${base}/${queryId}`
    : `${base}?q=${encodeURIComponent(JSON.stringify(query))}`
}

// Exact stat search on the official trade site; returns an error message or null.
// upgrade (idea 8): any base of the same kind, with at least the values this item
// has on the stats the price check picks by default (life, resistances, …)
export function openTradeSearch (text: string, upgrade = false): string | null {
  if (AppConfig().game === 'poe2') return openPoe2TradeSearch(text, upgrade)
  const q = tradeQueryFor(text, upgrade ? 'upgrade' : 'exact')
  if (typeof q === 'string') return q
  openTradeLink(tradeSiteUrl(q.query, q.league))
  return null
}

// Deathloom fork (PoE2 wave P4): a PoB-PoE2 item on the PoE2 trade site. Uniques by
// name, others by base type (instant buyout, cheapest first). Wave 5: the fallback when the
// PoE2 price check's parser can't read the item (poe2-gear-trade.ts does the stats).
// knownBase (once the PoE2 data is in): a base name the trade site wouldn't know is left
// out, because the site rejects the whole search for it (Gerhard 19 Dec 2026); a unique
// is then found by its name, anything else by its item class
export function poe2TradeQuery (text: string, knownBase?: (type: string) => boolean): { query: unknown } | string {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  const r = lines.findIndex(l => /^Rarity:/i.test(l))
  if (r < 0) return 'This item has no rarity line; try the price check button.'
  const rarity = lines[r].replace(/^Rarity:\s*/i, '').toLowerCase()
  const named = rarity === 'rare' || rarity === 'unique' || rarity === 'relic'
  const name = lines[r + 1] ?? ''
  const type = named ? (lines[r + 2] ?? '') : name
  if (!type || /^-+$/.test(type)) return "Couldn't read this item's base type."
  const q: Record<string, unknown> = { status: { option: 'securable' }, type, stats: [{ type: 'and', filters: [] }] }
  if (rarity === 'unique' || rarity === 'relic') q.name = name
  if (knownBase && !knownBase(type)) {
    delete q.type
    if (!q.name) {
      const cls = lines.find(l => /^Item Class:/i.test(l))?.replace(/^Item Class:\s*/i, '') ?? ''
      const category = poe2TradeCategory(cls)
      if (!category) return "The trade site doesn't know this item's base name; try the price check button."
      q.filters = { type_filters: { filters: { category: { option: category }, rarity: { option: 'nonunique' } } } }
    }
  }
  return { query: { query: q, sort: { price: 'asc' } } }
}

// Deathloom fork (PoE2 wave 5): with the PoE2 price check's stat filters (Upgrade too);
// the plain base-type search above when the item can't be read that way
function openPoe2TradeSearch (text: string, upgrade: boolean): string | null {
  const league = useLeagues().selectedId.value
  if (!league) return 'Pick a league first (price check window title).'
  const open = (query: unknown) => {
    openTradeLink(`${tradeSitePages('poe2', league).search}?q=${encodeURIComponent(JSON.stringify(query))}`)
  }
  const simple = (knownBase?: (type: string) => boolean) => {
    const q = poe2TradeQuery(text, knownBase)
    if (typeof q !== 'string') open(q.query)
    else console.warn('[gear trade] ' + q)
  }
  const first = poe2TradeQuery(text)
  if (typeof first === 'string') return first
  loadPoe2Data().then(() => {
    const r = poe2GearTradeRequest(text, upgrade ? 'upgrade' : 'exact', league)
    if (typeof r === 'string') simple((type) => Boolean(ITEM_BY_REF('ITEM', type)?.length))
    else open(r.query)
  }, () => { simple() })
  return null
}

// 22 Dec idea 22: a ready-made PoE2 trade query (Spirit check); returns an error message or null
export function openPoe2Query (query: unknown): string | null {
  const league = useLeagues().selectedId.value
  if (!league) return 'Pick a league first (price check window title).'
  openTradeLink(`${tradeSitePages('poe2', league).search}?q=${encodeURIComponent(JSON.stringify(query))}`)
  return null
}

// Deathloom fork (20 Nov 2026, Market → Shopping): trade search by item type only
// (gems), cheapest first, instant buyout. Returns an error message or null.
export function openTradeByType (type: string): string | null {
  const league = useLeagues().selectedId.value
  if (!league) return 'Pick a league first (price check window title).'
  // PoE2: the trade2 site (this went to PoE1's trade site before, 11 Dec 2026)
  openTradeLink(tradeTypeSearchUrl(AppConfig().game === 'poe2' ? 'poe2' : 'poe1', league, type, getTradeEndpoint()))
  return null
}

// Open the normal price check window for this item (stat filters, prices, build impact)
export function openPriceCheck (text: string, position: { x: number, y: number }) {
  Host.selfDispatch({
    name: 'MAIN->CLIENT::item-text',
    payload: {
      clipboard: text,
      position,
      focusOverlay: true,
      target: 'price-check'
    }
  })
}
