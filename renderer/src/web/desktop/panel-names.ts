// Deathloom fork (app review wave S3, 1 Dec 2026): one name per panel, used
// everywhere a panel is listed (overlay menu, Settings → Panels and Hotkeys, the
// All tab's Edit layout, the setup guide, the tour and Help). No imports: main,
// Config.ts and the widgets read panel-defs.ts, which reads this.

// UI review 13 Dec 2026: one canonical name per feature. The window's sub-tabs that
// show the same thing as a panel take their label from here too (PANEL_SUB_TAB).
export const PANEL_NAMES = {
  guide: 'Levelling guide',
  atlas: 'Atlas tree',
  session: 'This session',
  gear: 'Gear, gems and tree',
  tree: 'Tree map',
  progress: 'Build progress',
  market: 'Market',
  overview: 'All prices',
  money: 'Profit',
  trades: 'Whispers and ledger',
  search: 'Market search',
  board: 'Trade board',
  cheats: 'Cheat sheets'
} as const

export type NamedPanel = keyof typeof PANEL_NAMES

// what each panel holds (hover text and Settings → Panels)
export const PANEL_HINTS: Record<NamedPanel, string> = {
  guide: 'Campaign guide; in the window also quest gems, gem swaps and the next passives',
  atlas: 'Your atlas tree builds (PoE1)',
  session: 'Map timer, maps run and loot this session',
  gear: 'Gear, gems and tree of the active build',
  tree: 'Passive tree of the active build with the next passives',
  progress: 'Tree step, gem and gear ticks, Upgrade finder, Jewel finders, Boss readiness',
  market: 'Watched items, all prices, shopping and sell lists, bulk sell',
  overview: 'All poe.ninja prices',
  money: 'Strategy advisor, Content value, Currency counter, Gem levelling, Div card flips, Disenchant, Loot split, Farming',
  trades: 'Trade whispers and your ledger',
  search: 'Who sells an item, cheapest first',
  board: 'Give, sell and ask your group',
  cheats: 'League mechanics, recipes, league planners'
}

// UI review 13 Dec 2026: what the panel holds while PoE2 is played, where it differs
export const PANEL_HINTS_POE2: Partial<Record<NamedPanel, string>> = {
  guide: 'PoE2 campaign guide: acts and interludes, moving on as you enter zones',
  session: 'Waystone timer, maps run and loot this session',
  progress: 'Tree step, gem and gear ticks, Upgrade finder, Jewel finders (Megalomaniac), Boss readiness',
  money: 'Strategy advisor, Content value, Currency counter, Loot split, Farming',
  cheats: 'PoE2 cheat sheets: ascendancy trials, Ritual, Breach, Delirium, Expedition, Abyss, atlas'
}

export function panelHint (panel: NamedPanel, game: string | undefined): string {
  return (game === 'poe2' ? PANEL_HINTS_POE2[panel] : undefined) ?? PANEL_HINTS[panel]
}

// panel → the window sub-tab ('view/sub') that shows the same thing under the same
// name (tabs.ts reads the label from PANEL_NAMES; tests/help-index.test.mjs checks)
export const PANEL_SUB_TAB: Partial<Record<NamedPanel, string>> = {
  guide: 'levelling/guide',
  atlas: 'mapping/atlas',
  session: 'mapping/session',
  gear: 'build/build',
  progress: 'build/progress',
  trades: 'trade/whispers',
  search: 'trade/search',
  board: 'friends/board'
  // layout review 22 Dec 2026: the Cheat sheets panel shows every sheet and league tool in
  // one; the window splits them over League → This league, Mechanics and Recap
}

// order of the window's tabs (Levelling, Mapping, Build, Market, Profit, Trade,
// Friends, Reference): the overlay menu and the in-game panel list use it too
export const PANEL_ORDER: readonly NamedPanel[] = [
  'guide', 'atlas', 'session', 'gear', 'tree', 'progress', 'market', 'overview', 'money', 'trades', 'search', 'board', 'cheats'
]

// overlay widget type → panel
export const WIDGET_PANEL: Record<string, NamedPanel> = {
  'campaign-guide': 'guide',
  'atlas-tree': 'atlas',
  'play-session': 'session',
  'pob-gear': 'gear',
  'tree-map': 'tree',
  'market-history': 'market',
  'market-overview': 'overview',
  'money-tools': 'money',
  'trade-companion': 'trades',
  'market-search': 'search',
  'trade-board': 'board',
  'cheat-sheets': 'cheats'
}

// sort key for an overlay widget type: panels in tab order, everything else after
export function widgetOrder (type: string): number {
  const p = WIDGET_PANEL[type]
  return p ? PANEL_ORDER.indexOf(p) : PANEL_ORDER.length
}
