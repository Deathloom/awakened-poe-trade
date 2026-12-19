// Deathloom fork (PoE2 wave 5): Trade and Upgrade for PoB-PoE2 gear with real stat
// filters. The item text from the headless PoB (game Ctrl+C format) goes through the
// PoE2 price check's own parser and filters (renderer/src/poe2, from Exiled Exchange 2):
//  'exact'   Trade = this base type, all its mods at least these values (uniques: any copy)
//  'upgrade' Upgrade = any base of the same kind with the same mods (uniques: better rolls)
//  'similar' what the PoE2 price check picks by default (N1: rare estimate)
// Needs the PoE2 data loaded (loadPoe2Data). Tested in tests/poe2-parser.test.mjs.
import { AppConfig } from '@/web/Config'
import { parseClipboard } from '@/poe2/parser'
import { createPresets } from '@/poe2/web/price-check/filters/create-presets'
import { createTradeRequest } from '@/poe2/web/price-check/trade/pathofexile-trade'
import { clearMiscChoices } from './build-trade-query'

export type Poe2GearMode = 'exact' | 'upgrade' | 'similar'

export function poe2GearTradeRequest (text: string, mode: Poe2GearMode, league: string): { query: ReturnType<typeof createTradeRequest>, ticked: number } | string {
  const parsed = parseClipboard(text)
  if (parsed.isErr()) return "Couldn't read this item for a stat search."
  const item = parsed.value
  const widget = (AppConfig('price-check') ?? {}) as { collapseListings?: 'app' | 'api', activateStockFilter?: boolean, searchStatRange?: number }
  const presets = createPresets(item, {
    league,
    currency: undefined,
    listingType: 'securable',
    collapseListings: widget.collapseListings ?? 'app',
    activateStockFilter: widget.activateStockFilter ?? false,
    searchStatRange: widget.searchStatRange ?? 10,
    useEn: true,
    defaultAllSelected: false
  })
  const preset = presets.presets.find(p => p.id === presets.active) ?? presets.presets[0]
  if (!preset) return "Couldn't make a search for this item."
  const upgrade = mode === 'upgrade'
  if (mode !== 'similar' && preset.filters.searchRelaxed) preset.filters.searchRelaxed.disabled = !upgrade
  let ticked = 0
  if (mode !== 'similar' && (item.rarity !== 'Unique' || upgrade)) {
    for (const s of preset.stats) {
      if (s.hidden || !s.tradeId.length) continue
      if (s.roll) {
        if (s.roll.isNegated) continue
        s.roll.min = s.roll.value
        s.roll.max = ''
      }
      s.disabled = false
      ticked += 1
    }
  }
  // Gerhard 19 Dec 2026: instant buyout (was in person); Trade and Upgrade leave the
  // Miscellaneous yes/no filters at Any (the estimate keeps the price check's)
  preset.filters.trade.listingType = 'securable'
  const query = createTradeRequest(preset.filters, preset.stats, item)
  return { query: mode === 'similar' ? query : clearMiscChoices(query), ticked }
}
