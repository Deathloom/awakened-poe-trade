// Deathloom fork (review item 8, memory per window): the overlay widgets' specs
// (type, how many, default settings) without their components. Config.ts builds
// the default widget list from here, so the settings code no longer pulls every
// overlay widget (Settings, price check, item search…) into every window: the
// components stay in the overlay window's own lazy chunk (widget-registry.ts).
// No component or store imports here (types and panel-defs.ts only).
// Tested in tests/widget-specs.test.mjs.
import type { WidgetSpec, Widget as WidgetT, Anchor, WidgetMenu, PriceCheckWidget, ImageStripWidget, DelveGridWidget } from './widgets'
import type { StashSearchWidget } from '../stash-search/widget'
import type { ItemCheckWidget } from '../item-check/widget'
import type { ItemSearchWidget } from '../item-search/widget'
import type { PobGearWidget } from '../pob/widget'
import { EXTRA_PANELS } from '../desktop/panel-defs'

export interface TradeCompanionWidget extends WidgetT { anchor: Anchor }
export interface CampaignGuideWidget extends WidgetT { anchor: Anchor }
export interface MarketHistoryWidget extends WidgetT { anchor: Anchor }
export interface MarketSearchWidget extends WidgetT { anchor: Anchor }
export interface TradeBoardWidget extends WidgetT { anchor: Anchor }

// overlay/WidgetMenu.vue
export const MENU_SPEC = {
  type: 'menu',
  instances: 'single',
  initInstance: (): WidgetMenu => {
    return {
      wmId: 0,
      wmType: 'menu',
      wmTitle: '',
      wmWants: 'show',
      wmZorder: 1,
      wmFlags: ['invisible-on-blur', 'menu::skip'],
      anchor: {
        pos: 'tl',
        x: 5,
        y: 5
      },
      alwaysShow: false
    }
  }
} satisfies WidgetSpec

// settings/SettingsWindow.vue
export const SETTINGS_SPEC = {
  type: 'settings',
  instances: 'single',
  initInstance: () => {
    return {
      wmId: 0,
      wmType: 'settings',
      wmTitle: '{icon=fa-cog}',
      wmWants: 'hide',
      wmZorder: 'exclusive',
      wmFlags: ['invisible-on-blur', 'ignore-ui-visibility']
    }
  }
} satisfies WidgetSpec

// item-search/WidgetItemSearch.vue
export const ITEM_SEARCH_SPEC = {
  type: 'item-search',
  instances: 'single',
  initInstance: (): ItemSearchWidget => {
    return {
      wmId: 0,
      wmType: 'item-search',
      wmTitle: '{icon=fa-search}',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['invisible-on-blur'],
      anchor: {
        pos: 'tl',
        x: 10,
        y: 20
      },
      ocrGemsKey: null
    }
  }
} satisfies WidgetSpec

// stash-search/WidgetStashSearch.vue
export const STASH_SEARCH_SPEC = {
  type: 'stash-search',
  instances: 'multi',
  trNameKey: 'stash_search.name',
  defaultInstances: (): StashSearchWidget[] => {
    return [{
      wmId: 0,
      wmType: 'stash-search',
      wmTitle: 'Map rolling',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['invisible-on-blur'],
      anchor: {
        pos: 'tl',
        x: 35,
        y: 46
      },
      enableHotkeys: true,
      entries: [
        { id: 1, name: '', text: '"Pack Size: +3"', hotkey: null },
        { id: 2, name: '', text: 'Reflect', hotkey: null },
        { id: 3, name: '', text: '"Cannot Leech Life"', hotkey: null },
        { id: 4, name: '', text: '"Cannot Leech Mana"', hotkey: null }
      ]
    }, {
      wmId: 0,
      wmType: 'stash-search',
      wmTitle: 'Dump sorting',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['invisible-on-blur'],
      anchor: {
        pos: 'tl',
        x: 34,
        y: 56
      },
      enableHotkeys: true,
      entries: [
        { id: 1, name: '', text: 'Currency', hotkey: null },
        { id: 2, name: '', text: '"Divination Card"', hotkey: null },
        { id: 3, name: '', text: 'Fossil', hotkey: null },
        { id: 4, name: '', text: '"Map Tier"', hotkey: null },
        { id: 5, name: '', text: '"Map Device" "Rarity: Normal"', hotkey: null },
        { id: 6, name: '', text: 'Tane Laboratory', hotkey: null }
      ]
    }]
  }
} satisfies WidgetSpec

// price-check/PriceCheckWindow.vue
export const PRICE_CHECK_SPEC = {
  type: 'price-check',
  instances: 'single',
  initInstance: (): PriceCheckWidget => {
    return {
      wmId: 0,
      wmType: 'price-check',
      wmTitle: '',
      wmWants: 'hide',
      wmZorder: 'exclusive',
      wmFlags: ['hide-on-blur', 'menu::skip'],
      showRateLimitState: false,
      apiLatencySeconds: 2,
      collapseListings: 'api',
      smartInitialSearch: true,
      lockedInitialSearch: true,
      activateStockFilter: false,
      builtinBrowser: false,
      hotkey: 'D',
      hotkeyHold: 'Ctrl',
      hotkeyLocked: 'Ctrl + Alt + D',
      showSeller: false,
      searchStatRange: 10,
      showCursor: true,
      requestPricePrediction: false,
      merchantOnly: true,
      defaultCurrency: null,
      // Deathloom fork: PoE2 price check settings (Exiled Exchange 2 defaults)
      rememberCurrency: false,
      defaultAllSelected: false,
      itemHoverTooltip: 'keybind',
      alwaysShowTier: false,
      coreCurrency: 'exalted',
      currencyVolume: 'both',
      rememberListingType: false,
      savedAugments: {},
      instantCard: true,
      claudeLink: false
    }
  }
} satisfies WidgetSpec

// item-check/WidgetItemCheck.vue
export const ITEM_CHECK_SPEC = {
  type: 'item-check',
  instances: 'single',
  initInstance: (): ItemCheckWidget => {
    return {
      wmId: 0,
      wmType: 'item-check',
      wmTitle: '',
      wmWants: 'hide',
      wmZorder: 'exclusive',
      wmFlags: ['hide-on-blur', 'menu::skip'],
      hotkey: null,
      wikiKey: null,
      poedbKey: null,
      craftOfExileKey: null,
      stashSearchKey: null,
      maps: {
        profile: 1,
        showNewStats: false,
        selectedStats: [
          { matcher: 'Players have #% to all maximum Resistances', decision: 'w--' },
          { matcher: 'Monsters reflect #% of Physical Damage', decision: 'd--' },
          { matcher: 'Monsters reflect #% of Elemental Damage', decision: 'd--' },
          { matcher: 'Area contains two Unique Bosses', decision: 'g--' }
        ]
      }
    }
  }
} satisfies WidgetSpec

// overlay/WidgetImageStrip.vue
export const IMAGE_STRIP_SPEC = {
  type: 'image-strip',
  instances: 'multi',
  trNameKey: 'image_strip.name',
  defaultInstances: (): ImageStripWidget[] => {
    return [{
      wmId: 0,
      wmType: 'image-strip',
      // review 12 Dec 2026: was "Cheat sheets", next to the real Cheat sheets panel
      wmTitle: 'Image strip',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['invisible-on-blur'],
      anchor: {
        pos: 'tc',
        x: 50,
        y: 10
      },
      images: []
    }]
  }
} satisfies WidgetSpec

// overlay/WidgetDelveGrid.vue
export const DELVE_GRID_SPEC = {
  type: 'delve-grid',
  instances: 'single',
  initInstance: (): DelveGridWidget => {
    return {
      wmId: 0,
      wmType: 'delve-grid',
      wmTitle: '',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['hide-on-focus', 'menu::skip'],
      toggleKey: null
    }
  }
} satisfies WidgetSpec

// pob/WidgetPobGear.vue
export const POB_GEAR_SPEC = {
  type: 'pob-gear',
  instances: 'single',
  initInstance: (): PobGearWidget => {
    return {
      wmId: 0,
      wmType: 'pob-gear',
      wmTitle: '{icon=fa-hammer}',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['invisible-on-blur'],
      anchor: {
        pos: 'tl',
        x: 35,
        y: 10
      }
    }
  }
} satisfies WidgetSpec

// companion/WidgetTradeCompanion.vue
export const TRADE_COMPANION_SPEC = {
  type: 'trade-companion',
  instances: 'single',
  initInstance: (): TradeCompanionWidget => ({
    wmId: 0,
    wmType: 'trade-companion',
    wmTitle: '{icon=fa-handshake}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['invisible-on-blur'],
    anchor: { pos: 'tr', x: 98, y: 20 }
  })
} satisfies WidgetSpec

// companion/WidgetCampaignGuide.vue
export const CAMPAIGN_GUIDE_SPEC = {
  type: 'campaign-guide',
  instances: 'single',
  initInstance: (): CampaignGuideWidget => ({
    wmId: 0,
    wmType: 'campaign-guide',
    wmTitle: '{icon=fa-route}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['invisible-on-blur'],
    anchor: { pos: 'tl', x: 1, y: 30 }
  })
} satisfies WidgetSpec

// market-history/WidgetMarketHistory.vue
export const MARKET_HISTORY_SPEC = {
  type: 'market-history',
  instances: 'single',
  initInstance: (): MarketHistoryWidget => ({
    wmId: 0,
    wmType: 'market-history',
    wmTitle: '{icon=fa-chart-line}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['invisible-on-blur'],
    anchor: { pos: 'tl', x: 40, y: 15 }
  })
} satisfies WidgetSpec

// setup/WidgetSetupGuide.vue
export const SETUP_GUIDE_SPEC = {
  type: 'setup-guide',
  instances: 'single',
  initInstance: (): WidgetT => ({
    wmId: 0,
    wmType: 'setup-guide',
    wmTitle: '{icon=fa-magic}',
    wmWants: 'hide',
    wmZorder: 'exclusive',
    wmFlags: ['invisible-on-blur', 'menu::skip']
  })
} satisfies WidgetSpec

// market-search/WidgetMarketSearch.vue
export const MARKET_SEARCH_SPEC = {
  type: 'market-search',
  instances: 'single',
  initInstance: (): MarketSearchWidget => ({
    wmId: 0,
    wmType: 'market-search',
    wmTitle: '{icon=fa-search-dollar}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['invisible-on-blur'],
    anchor: { pos: 'tc', x: 50, y: 10 }
  })
} satisfies WidgetSpec

// trade-board/WidgetTradeBoard.vue
export const TRADE_BOARD_SPEC = {
  type: 'trade-board',
  instances: 'single',
  initInstance: (): TradeBoardWidget => ({
    wmId: 0,
    wmType: 'trade-board',
    wmTitle: '{icon=fa-people-carry}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['invisible-on-blur'],
    anchor: { pos: 'tc', x: 50, y: 10 }
  })
} satisfies WidgetSpec

// cheats/WidgetZoneSheet.vue
export const ZONE_SHEET_SPEC = {
  type: 'zone-sheet',
  instances: 'single',
  initInstance: (): WidgetT & { anchor: Anchor } => ({
    wmId: 0,
    wmType: 'zone-sheet',
    wmTitle: '{icon=fa-book}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['menu::skip'],
    anchor: { pos: 'tr', x: 98, y: 18 }
  })
} satisfies WidgetSpec

// cheats/WidgetConquerorsCard.vue (17 Dec 2026): the Conquerors Advisor in short, PoE2
export const CONQUERORS_CARD_SPEC = {
  type: 'conquerors-card',
  instances: 'single',
  initInstance: (): WidgetT & { anchor: Anchor } => ({
    wmId: 0,
    wmType: 'conquerors-card',
    wmTitle: '{icon=fa-chess-rook}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['menu::skip'],
    anchor: { pos: 'tr', x: 98, y: 18 }
  })
} satisfies WidgetSpec

// companion/WidgetHideoutNews.vue (idea 14)
export const HIDEOUT_NEWS_SPEC = {
  type: 'hideout-news',
  instances: 'single',
  initInstance: (): WidgetT & { anchor: Anchor } => ({
    wmId: 0,
    wmType: 'hideout-news',
    wmTitle: '{icon=fa-home}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['menu::skip'],
    anchor: { pos: 'tc', x: 50, y: 22 }
  })
} satisfies WidgetSpec

// companion/WidgetDeathRecap.vue
export const DEATH_RECAP_SPEC = {
  type: 'death-recap',
  instances: 'single',
  initInstance: (): WidgetT & { anchor: Anchor } => ({
    wmId: 0,
    wmType: 'death-recap',
    wmTitle: '{icon=fa-skull}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['menu::skip'],
    anchor: { pos: 'tc', x: 50, y: 12 }
  })
} satisfies WidgetSpec

// companion/WidgetLevelPing.vue
export const LEVEL_PING_SPEC = {
  type: 'level-ping',
  instances: 'single',
  initInstance: (): WidgetT & { anchor: Anchor } => ({
    wmId: 0,
    wmType: 'level-ping',
    wmTitle: '{icon=fa-arrow-circle-up}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['menu::skip'],
    anchor: { pos: 'tl', x: 2, y: 30 }
  })
} satisfies WidgetSpec

// learn/WidgetCoachCard.vue (new-player mode, 22 Dec 2026)
export const COACH_CARD_SPEC = {
  type: 'coach-card',
  instances: 'single',
  initInstance: (): WidgetT & { anchor: Anchor } => ({
    wmId: 0,
    wmType: 'coach-card',
    wmTitle: '{icon=fa-graduation-cap}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['menu::skip'],
    anchor: { pos: 'tl', x: 2, y: 55 }
  })
} satisfies WidgetSpec

// pob/WidgetTreeOverlay.vue
export const TREE_OVERLAY_SPEC = {
  type: 'tree-overlay',
  instances: 'single',
  initInstance: (): WidgetT => ({
    wmId: 0,
    wmType: 'tree-overlay',
    wmTitle: '{icon=fa-project-diagram}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: []
  })
} satisfies WidgetSpec

// essence-scan/WidgetEssenceScan.vue
export const ESSENCE_SCAN_SPEC = {
  type: 'essence-scan',
  instances: 'single',
  initInstance: (): WidgetT & { anchor: Anchor } => ({
    wmId: 0,
    wmType: 'essence-scan',
    wmTitle: '{icon=fa-gem}',
    wmWants: 'hide',
    wmZorder: null,
    wmFlags: ['menu::skip'],
    anchor: { pos: 'tr', x: 97, y: 22 }
  })
} satisfies WidgetSpec

// tree map, atlas tree, this session, market overview… (one widget type each,
// all drawn by WidgetPanel.vue)
export function panelWidgetSpecs (): WidgetSpec[] {
  return EXTRA_PANELS.filter(p => p.widget).map((p, i) => ({
    type: p.widget,
    instances: 'single',
    initInstance: (): WidgetT & { anchor: Anchor } => ({
      wmId: 0,
      wmType: p.widget,
      wmTitle: `{icon=${p.icon}}`,
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['invisible-on-blur'],
      anchor: { pos: 'tc', x: 40 + i * 4, y: 12 + i * 2 }
    })
  }))
}

// Every registered widget, in the order the overlay registers them (the default
// settings number them in this order, so don't reorder).
export const WIDGET_SPECS: readonly WidgetSpec[] = [
  // Core
  MENU_SPEC,
  SETTINGS_SPEC,
  // Extra
  ITEM_SEARCH_SPEC,
  STASH_SEARCH_SPEC,
  PRICE_CHECK_SPEC,
  ITEM_CHECK_SPEC,
  IMAGE_STRIP_SPEC,
  DELVE_GRID_SPEC,
  // Deathloom fork
  POB_GEAR_SPEC,
  TRADE_COMPANION_SPEC,
  CAMPAIGN_GUIDE_SPEC,
  MARKET_HISTORY_SPEC,
  SETUP_GUIDE_SPEC,
  MARKET_SEARCH_SPEC,
  TRADE_BOARD_SPEC,
  ZONE_SHEET_SPEC,
  DEATH_RECAP_SPEC,
  LEVEL_PING_SPEC,
  TREE_OVERLAY_SPEC,
  ESSENCE_SCAN_SPEC,
  CONQUERORS_CARD_SPEC,
  HIDEOUT_NEWS_SPEC,
  // new-player mode (22 Dec 2026): after the older cards, so existing numbering stays
  COACH_CARD_SPEC,
  ...panelWidgetSpecs()
]

// The default widget list for new settings: one of each single widget, the
// default ones of each multi widget, numbered 1, 2, 3… in spec order.
export function defaultWidgets (specs: readonly WidgetSpec[] = WIDGET_SPECS): WidgetT[] {
  const widgets: WidgetT[] = []
  for (const spec of specs) {
    const res: WidgetT[] = []
    if (spec.instances === 'single') {
      res.push(spec.initInstance!())
    } else if (spec.instances === 'multi' && spec.defaultInstances != null) {
      res.push(...spec.defaultInstances())
    }
    for (const config of res) {
      config.wmId = widgets.length + 1
      widgets.push(config)
    }
  }
  return widgets
}
