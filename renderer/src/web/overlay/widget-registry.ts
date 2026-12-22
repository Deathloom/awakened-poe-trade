import { defineComponent, h, type Component } from 'vue'
import type { WidgetSpec } from './interfaces'
import { AppConfig } from '@/web/Config'
import { POE1_ONLY_WIDGETS } from '@ipc/game'
import WidgetStashSearch from '../stash-search/WidgetStashSearch.vue'
import WidgetMenu from './WidgetMenu.vue'
import PriceCheckWindow from '@/web/price-check/PriceCheckWindow.vue'
import WidgetItemCheck from '@/web/item-check/WidgetItemCheck.vue'
import WidgetImageStrip from './WidgetImageStrip.vue'
import WidgetDelveGrid from './WidgetDelveGrid.vue'
import WidgetItemSearch from '../item-search/WidgetItemSearch.vue'
import WidgetSettings from '../settings/SettingsWindow.vue'
import WidgetPobGear from '../pob/WidgetPobGear.vue'
import WidgetTradeCompanion from '../companion/WidgetTradeCompanion.vue'
import WidgetCampaignGuide from '../companion/WidgetCampaignGuide.vue'
import WidgetMarketHistory from '../market-history/WidgetMarketHistory.vue'
import WidgetSetupGuide from '../setup/WidgetSetupGuide.vue'
import WidgetMarketSearch from '../market-search/WidgetMarketSearch.vue'
import WidgetTradeBoard from '../trade-board/WidgetTradeBoard.vue'
import WidgetPanel from './WidgetPanel.vue'
import WidgetZoneSheet from '../cheats/WidgetZoneSheet.vue'
import WidgetConquerorsCard from '../cheats/WidgetConquerorsCard.vue'
import WidgetDeathRecap from '../companion/WidgetDeathRecap.vue'
import WidgetHideoutNews from '../companion/WidgetHideoutNews.vue'
import WidgetLevelPing from '../companion/WidgetLevelPing.vue'
import WidgetCoachCard from '../learn/WidgetCoachCard.vue'
import WidgetTreeOverlay from '../pob/WidgetTreeOverlay.vue'
import WidgetEssenceScan from '../essence-scan/WidgetEssenceScan.vue'
import { WIDGET_SPECS, panelWidgetSpecs } from './widget-specs'

// Deathloom fork: upstream widgets replaced by Orbhoarder panels. Still
// registered (upstream merges stay simple) but can't be added any more, and
// existing ones are removed from the settings (Config.ts).
//   timer: This session has a stopwatch (audit 3 Dec: no longer registered;
//     its saved widgets are still dropped in Config.ts)
//   stash-search: saved search strings in Build panel → Notes
export const REMOVED_WIDGETS: ReadonlySet<string> = new Set(['timer', 'stash-search'])

type WidgetComponent = Component & { widget: WidgetSpec }

// draws nothing (a PoE1-only widget while PoE2 is played)
const NOT_IN_THIS_GAME = defineComponent({ name: 'NotInThisGame', inheritAttrs: false, render: () => h('div', { hidden: true }) })

export const registry = {
  widgets: [] as WidgetComponent[],

  getWidgetComponent (wmType: string) {
    // UI review 13 Dec 2026: a PoE1-only widget (Item search, Delve grid) left open draws
    // nothing while PoE2 is played (the menu doesn't offer it there either)
    if (POE1_ONLY_WIDGETS.has(wmType) && AppConfig().game === 'poe2') return NOT_IN_THIS_GAME
    return this.widgets.find(component => component.widget.type === wmType)
  }
}

// review item 8: the order (and the default settings) come from widget-specs.ts;
// each component's `widget` is its spec from there
const COMPONENTS: Record<string, unknown> = {
  [WidgetMenu.widget.type]: WidgetMenu,
  [WidgetSettings.widget.type]: WidgetSettings,
  [WidgetItemSearch.widget.type]: WidgetItemSearch,
  [WidgetStashSearch.widget.type]: WidgetStashSearch,
  [PriceCheckWindow.widget.type]: PriceCheckWindow,
  [WidgetItemCheck.widget.type]: WidgetItemCheck,
  [WidgetImageStrip.widget.type]: WidgetImageStrip,
  [WidgetDelveGrid.widget.type]: WidgetDelveGrid,
  // Deathloom fork
  [WidgetPobGear.widget.type]: WidgetPobGear,
  [WidgetTradeCompanion.widget.type]: WidgetTradeCompanion,
  [WidgetCampaignGuide.widget.type]: WidgetCampaignGuide,
  [WidgetMarketHistory.widget.type]: WidgetMarketHistory,
  [WidgetSetupGuide.widget.type]: WidgetSetupGuide,
  [WidgetMarketSearch.widget.type]: WidgetMarketSearch,
  [WidgetTradeBoard.widget.type]: WidgetTradeBoard,
  // N2: matching cheat sheet on zone entry
  [WidgetZoneSheet.widget.type]: WidgetZoneSheet,
  // 17 Dec 2026: Conquerors Advisor in short (PoE2, hotkey or a Conquerors area)
  [WidgetConquerorsCard.widget.type]: WidgetConquerorsCard,
  [WidgetDeathRecap.widget.type]: WidgetDeathRecap,
  [WidgetHideoutNews.widget.type]: WidgetHideoutNews,
  // backlog #11: level-up card
  [WidgetLevelPing.widget.type]: WidgetLevelPing,
  // new-player mode: coaching cards while Learning mode is on
  [WidgetCoachCard.widget.type]: WidgetCoachCard,
  // passive tree over the game's own tree (screen only)
  [WidgetTreeOverlay.widget.type]: WidgetTreeOverlay,
  // essence scan card (screen reading)
  [WidgetEssenceScan.widget.type]: WidgetEssenceScan
}
// tree map, atlas tree, this session, market overview… (one widget type each)
const PANEL_TYPES = new Set(panelWidgetSpecs().map(spec => spec.type))
for (const spec of WIDGET_SPECS) {
  const component = COMPONENTS[spec.type] ??
    (PANEL_TYPES.has(spec.type) ? { ...(WidgetPanel as object), widget: spec } : undefined)
  if (!component) throw new Error(`No component for widget ${spec.type}`)
  registry.widgets.push(component as WidgetComponent)
}
