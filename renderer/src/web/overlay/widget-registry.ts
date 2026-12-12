import type { Component } from 'vue'
import type { WidgetSpec } from './interfaces'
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
import WidgetDeathRecap from '../companion/WidgetDeathRecap.vue'
import WidgetLevelPing from '../companion/WidgetLevelPing.vue'
import WidgetTreeOverlay from '../pob/WidgetTreeOverlay.vue'
import WidgetEssenceScan from '../essence-scan/WidgetEssenceScan.vue'
import { panelWidgetSpecs } from './panel-widgets'

// Deathloom fork: upstream widgets replaced by Orbhoarder panels. Still
// registered (upstream merges stay simple) but can't be added any more, and
// existing ones are removed from the settings (Config.ts).
//   timer: This session has a stopwatch (audit 3 Dec: no longer registered;
//     its saved widgets are still dropped in Config.ts)
//   stash-search: saved search strings in Build panel → Notes
export const REMOVED_WIDGETS: ReadonlySet<string> = new Set(['timer', 'stash-search'])

type WidgetComponent = Component & { widget: WidgetSpec }

export const registry = {
  widgets: [] as WidgetComponent[],

  getWidgetComponent (wmType: string) {
    return this.widgets.find(component => component.widget.type === wmType)
  }
}

// Core
registry.widgets.push(WidgetMenu as unknown as WidgetComponent)
registry.widgets.push(WidgetSettings as unknown as WidgetComponent)
// Extra
registry.widgets.push(WidgetItemSearch as unknown as WidgetComponent)
registry.widgets.push(WidgetStashSearch as unknown as WidgetComponent)
registry.widgets.push(PriceCheckWindow as unknown as WidgetComponent)
registry.widgets.push(WidgetItemCheck as unknown as WidgetComponent)
registry.widgets.push(WidgetImageStrip as unknown as WidgetComponent)
registry.widgets.push(WidgetDelveGrid as unknown as WidgetComponent)
// Deathloom fork
registry.widgets.push(WidgetPobGear as unknown as WidgetComponent)
registry.widgets.push(WidgetTradeCompanion as unknown as WidgetComponent)
registry.widgets.push(WidgetCampaignGuide as unknown as WidgetComponent)
registry.widgets.push(WidgetMarketHistory as unknown as WidgetComponent)
registry.widgets.push(WidgetSetupGuide as unknown as WidgetComponent)
registry.widgets.push(WidgetMarketSearch as unknown as WidgetComponent)
registry.widgets.push(WidgetTradeBoard as unknown as WidgetComponent)
// N2: matching cheat sheet on zone entry
registry.widgets.push(WidgetZoneSheet as unknown as WidgetComponent)
registry.widgets.push(WidgetDeathRecap as unknown as WidgetComponent)
// backlog #11: level-up card
registry.widgets.push(WidgetLevelPing as unknown as WidgetComponent)
// passive tree over the game's own tree (screen only)
registry.widgets.push(WidgetTreeOverlay as unknown as WidgetComponent)
// essence scan card (screen reading)
registry.widgets.push(WidgetEssenceScan as unknown as WidgetComponent)
// tree map, atlas tree, this session, market overview (one widget type each)
for (const spec of panelWidgetSpecs()) {
  registry.widgets.push({ ...(WidgetPanel as object), widget: spec } as unknown as WidgetComponent)
}
