// Deathloom fork (app review wave S, 1 Dec 2026): every tab and sub-tab of the
// Orbhoarder window in one place. The window, Help's "Where is what", the tour and
// the "?" buttons all read these lists, and tests/help-index.test.mjs fails when a
// tab or sub-tab has no Help entry. Pure (no Vue, no Config).
import type { Game } from '@ipc/game'
import { PANEL_NAMES } from './panel-names'

// UI review 13 Dec 2026: titlePoe2 is the hover text while PoE2 is played (titleFor)
export interface ViewDef { key: string, label: string, icon: string, title: string, titlePoe2?: string }
// poe1Only: hidden while PoE2 is the active game
// ownPoe2: the sub-tab shows its own PoE2 version while PoE2 is played (tagged PoE2)
// panelOnly: a sub-tab of the panel only, not of the window's tab (Market → All prices
//   sits beside Market in the window)
// learnOnly (cut list, 22 Dec 2026): shown only while Learning mode is on (or while it is the open one)
export interface SubTabDef { id: string, label: string, icon?: string, title?: string, titlePoe2?: string, poe1Only?: boolean, ownPoe2?: boolean, panelOnly?: boolean, learnOnly?: boolean }

// the hover text for the game being played
export function titleFor (def: { title?: string, titlePoe2?: string }, game: Game | undefined): string {
  return (game === 'poe2' && def.titlePoe2) || def.title || ''
}

// Deathloom fork (layout review, 27 Nov 2026): tabs named after what you are doing.
// Old tab names (Atlas, Lab, Trades, Board, Trade site, Help) still open their new
// place: view-route.ts
export const VIEWS = [
  // UI review 13 Dec 2026: "All" is the Dashboard, "Web" is poe.ninja (keys kept for saved places)
  { key: 'overview', label: 'Dashboard', icon: 'fa-th-large', title: 'Everything at once: pick the Levelling, Mapping or Trader layout, Edit layout adds and moves panels' },
  { key: 'levelling', label: 'Levelling', icon: 'fa-route', title: "Levelling guide with quest gems, gem swaps and the next passives, and today's Lab layouts", titlePoe2: 'The PoE2 campaign guide: acts and interludes, moving on as you enter zones' },
  { key: 'mapping', label: 'Mapping', icon: 'fa-globe', title: 'Atlas tree, Strategy advisor (what to farm now), This session (map timer, loot), Farming (profit per hour) and Map mods', titlePoe2: 'Strategy advisor (what to farm now), This session (waystone timer, loot) and Farming (profit per hour)' },
  // layout review 22 Dec 2026 (step 2): each game's current league gets a tab (was Reference → This league and Cheat sheets, and Profit → Content value)
  { key: 'league', label: 'League', icon: 'fa-flag', title: "This league's own tools (Covens of Umbra with Fate values, Thread planner, Viscera, Temple, Wombgifts, Challenges), how each league mechanic works, what its rewards are worth today, and your league recap", titlePoe2: "This league's own tools (the Conquerors helper), how each mechanic works, what its rewards are worth today, and your league recap" },
  { key: 'build', label: 'Build', icon: 'fa-hammer', title: 'Gear, gems and tree of the active build, Build progress, Jewels and Get a build', titlePoe2: 'Gear, gems and tree of the active Path of Building (PoE2) build, Build progress, Jewels and Get a build' },
  { key: 'craft', label: 'Craft', icon: 'fa-flask', title: 'Crafting simulator and Divine Orb re-roll odds', titlePoe2: 'PoE2 crafting simulator (desecration, no Alteration) and Divine Orb re-roll odds' },
  { key: 'market', label: 'Market', icon: 'fa-chart-line', title: 'Prices: watched items next to all poe.ninja prices, Shopping and Sell lists, Currency counter, Flips and poe.ninja in the window', titlePoe2: 'PoE2 prices in exalted: watched items next to all poe.ninja prices, Shopping and Sell lists, Currency counter and poe.ninja in the window' },
  { key: 'trade', label: 'Trade', icon: 'fa-handshake', title: 'Trading right now: Whispers and ledger, Market search and Bulk sell' },
  { key: 'learn', label: 'Learn', icon: 'fa-graduation-cap', title: 'Start here, tips and guides for new players, useful sites, and how to use Orbhoarder (Help)' },
  { key: 'settings', label: 'Settings', icon: 'fa-cog', title: 'All Orbhoarder settings (the same as the overlay menu cog)' }
] as const satisfies readonly ViewDef[]
export type ViewKey = typeof VIEWS[number]['key']

// layout review 22 Dec 2026 (step 3): Trials (PoE1: Lab layouts + run checklist; PoE2: the
// ascendancy trials sheet) join Levelling. Cut list 22 Dec 2026 (Gerhard): Recipes went; the
// vendor and bench recipes are in the cheat sheets (League → Mechanics, the Cheat sheets panel)
export const LEVELLING_TABS = [
  { id: 'guide', label: PANEL_NAMES.guide, icon: 'fa-route', title: 'Campaign guide, quest gems, gem swaps and the next passives', titlePoe2: 'The PoE2 campaign guide: acts and interludes' },
  { id: 'trials', label: 'Trials', icon: 'fa-dungeon', title: "Today's labyrinth layouts on poelab.com (community site, shown as-is) and your run checklist", titlePoe2: 'Ascendancy trials: the Trial of the Sekhemas and the Trial of Chaos, how they work and what to watch for' }
] as const satisfies readonly SubTabDef[]

export const MAPPING_TABS = [
  { id: 'atlas', label: PANEL_NAMES.atlas, icon: 'fa-globe', title: 'Your atlas tree builds: step along one, edit and share', poe1Only: true },
  // layout review 22 Dec 2026 (step 4): was Profit → Strategy advisor; plan, run and log in one tab
  { id: 'advisor', label: 'Strategy advisor', icon: 'fa-compass', title: 'Which farming strategy makes the most currency now (poe.ninja prices and your own runs); Start run sets Farming to it', titlePoe2: 'Which PoE2 farming strategy makes the most exalted now (guide estimates priced with poe.ninja, then your own runs)' },
  { id: 'session', label: PANEL_NAMES.session, icon: 'fa-stopwatch', title: 'Map timer, maps run and loot this session', titlePoe2: 'Waystone timer, maps run and loot this session' },
  { id: 'mods', label: 'Map mods', icon: 'fa-skull-crossbones', title: 'Map mods to colour in the map check (the same as Settings → Map mods)', poe1Only: true },
  // UI review 13 Dec 2026: one name, Farming (the Profit panel and Dashboard use it too);
  // this one also shows the Strategy advisor's Top 3, which the hover text says
  { id: 'farm', label: 'Farming', icon: 'fa-seedling', title: "Profit per map and per hour, by strategy or league mechanic, under the Strategy advisor's Top 3 right now" }
  // cut list 22 Dec 2026 (Gerhard): Loot split went (a group tool)
] as const satisfies readonly SubTabDef[]

export const BUILD_TABS = [
  { id: 'build', label: PANEL_NAMES.gear, icon: 'fa-hammer', title: 'Gear, gems and tree of the active build', titlePoe2: 'Gear, gems and tree of the active Path of Building (PoE2) build' },
  { id: 'progress', label: PANEL_NAMES.progress, icon: 'fa-tasks', title: 'Tree step, gem and gear ticks, Upgrade finder, Best mods per slot, Boss readiness' },
  // layout review 22 Dec 2026 (step 5): build tools, one home (were Craft → Timeless jewels and Jewel finders)
  { id: 'jewels', label: 'Jewels', icon: 'fa-gem', title: "Jewel finders (Megalomaniac, Watcher's Eye, Forbidden pair) and the Timeless jewel explorer, for your build", titlePoe2: 'Megalomaniac (Diamond) by notable name, as a PoE2 trade search' },
  { id: 'get', label: 'Get a build', icon: 'fa-file-import', title: "Import a build, build sites for the game you play (PoE1 or PoE2) and friends' builds" },
  // 22 Dec 2026: the Friends tab went; build sync (Discord sign-in) lives here now
  { id: 'sync', label: 'Build sync', icon: 'fa-cloud', title: 'Sync your builds and share them with friends you approve, PoE1 and PoE2 (sign in with Discord)' }
] as const satisfies readonly SubTabDef[]

// The simulator has its own PoE2 version (13 Dec 2026); Divine re-roll works in both.
// Cut list 22 Dec 2026 (Gerhard): Crafting costs went (the simulator shows the cost per hit)
export const CRAFT_TABS = [
  { id: 'craft', label: 'Crafting simulator', icon: 'fa-dice', title: 'Crafting simulator: try a craft on an item step by step', titlePoe2: 'PoE2 crafting simulator: no Alteration, Chaos swaps one mod, desecration', ownPoe2: true },
  { id: 'divine', label: 'Divine re-roll', icon: 'fa-percentage', title: 'Odds of hitting the rolls you want with Divine Orbs' }
] as const satisfies readonly SubTabDef[]

// UI review 13 Dec 2026: All prices is a sub-tab of the Market panel only; the window
// shows it beside the Market (panelOnly, so Help and Ctrl+K never send you to it)
export const MARKET_TABS = [
  { id: 'watched', label: 'Watched', icon: 'fa-star', title: 'Items you watch: a week of prices and price alerts' },
  { id: 'all', label: PANEL_NAMES.overview, icon: 'fa-coins', title: 'Every poe.ninja price: risers, fallers, outlook', panelOnly: true },
  { id: 'shop', label: 'Shopping', icon: 'fa-shopping-cart', title: 'What your build still needs (uniques and gems) and what it costs', titlePoe2: "Things you want to buy (From build adds your PoE2 build's uniques): price now, a week of prices, buy now or wait" },
  { id: 'sell', label: 'Sell list', icon: 'fa-tags', title: 'What you plan to sell: value now and whether to wait' },
  // 100 ideas #1, #10: your price checks and the trade searches you opened
  { id: 'checked', label: 'Checked', icon: 'fa-history', title: 'Items you price checked, with what each was worth, and the trade searches you opened from a price check' },
  // layout review 22 Dec 2026 (step 4): from Profit (Currency counter, Flips) and the poe.ninja tab;
  // Bulk sell went to Trade
  { id: 'counter', label: 'Currency counter', icon: 'fa-calculator', title: "What your typed stash counts are worth at today's poe.ninja prices" },
  { id: 'flips', label: 'Flips', icon: 'fa-exchange-alt', title: 'Price flips: Gem levelling, Div card flips and Disenchant (poe.ninja)', poe1Only: true }
  // cut list 22 Dec 2026 (Gerhard): poe.ninja inside the window went (your browser does it better)
] as const satisfies readonly SubTabDef[]

export const TRADE_TABS = [
  { id: 'whispers', label: PANEL_NAMES.trades, icon: 'fa-handshake', title: 'Trade whispers and a ledger of what you bought and sold' },
  { id: 'search', label: PANEL_NAMES.search, icon: 'fa-search-dollar', title: 'Who sells an item, cheapest first' },
  // layout review 22 Dec 2026 (step 4): was Market → Bulk sell (it makes a trade message)
  { id: 'bulk', label: 'Bulk sell', icon: 'fa-boxes', title: 'Bulk ratios: poe.ninja vs the Currency Exchange, copy a WTS line' }
  // cut list 22 Dec 2026 (Gerhard): GGG's trade site inside the window went; Trade buttons
  // open it in your browser
] as const satisfies readonly SubTabDef[]

// layout review 22 Dec 2026 (step 2): the League tab. This league (PoE1: Covens of Umbra
// sheet + Fate values and the planners; PoE2: the Conquerors helper), Mechanics (every
// other cheat sheet), Rewards (Content value, was Profit) and Recap (both games)
export const LEAGUE_TABS = [
  { id: 'this', label: 'This league', icon: 'fa-flag', title: 'Covens of Umbra (with Fate reward values), Thread planner, Viscera, Temple, Wombgifts, Challenges and the league checklist', titlePoe2: 'The Conquerors of Wraeclast helper: advisor, battles, pace, guides' },
  { id: 'mechanics', label: 'Mechanics', icon: 'fa-book', title: 'How each league mechanic works: Betrayal, Heist, Delve, Sanctum, Incursion and Temple, Labyrinth, Endgame bosses, Map mechanics', titlePoe2: 'PoE2: ascendancy trials, Ritual, Breach, Delirium, Expedition, Abyss and the atlas' },
  { id: 'rewards', label: 'Rewards', icon: 'fa-scroll', title: 'What each reward of a content is worth today and how to farm it (poe.ninja)', titlePoe2: 'PoE2 content rewards priced today: Breach, Essences, Delirium, Ritual, Expedition, Abyss, Runes and Soul Cores, tablets, relics' },
  { id: 'recap', label: 'Recap', icon: 'fa-chart-pie', title: 'Your league so far: maps, profit, trades, levels and where you die' }
] as const satisfies readonly SubTabDef[]

// layout review 22 Dec 2026 (step 3): Learn replaces Reference. Guides and sites (picked links
// per game) and Using Orbhoarder (the Help page). Recent alerts went to the bell on the top bar.
export const LEARN_TABS = [
  // new-player mode, first cut (22 Dec 2026): one checklist from first character to first trade
  { id: 'start', label: 'Start here', icon: 'fa-flag-checkered', title: 'New to the game? A checklist from your first character to your first trade; steps tick by themselves where Orbhoarder can see it' },
  // new-player guides (29 Dec 2026): practical guides per stage, with or without Learning mode
  { id: 'tips', label: 'Tips and guides', icon: 'fa-lightbulb', title: 'Practical guides for new players: your first hour, a starter build, the campaign, gems, gear, dying less, loot, currency, trading, your first maps and common mistakes' },
  { id: 'basics', label: 'Game basics', icon: 'fa-graduation-cap', title: 'Twelve short lessons on how the game works (classes, skills, the tree, defences, items, currency, the endgame, trading safely), each with where Orbhoarder helps', learnOnly: true },
  { id: 'tours', label: 'Tours', icon: 'fa-route', title: 'Short tours that open the real place and point at the real button: the window, your first price check, your build, the Levelling guide, trading', learnOnly: true },
  { id: 'glossary', label: 'Glossary', icon: 'fa-spell-check', title: 'Every game word in one searchable list, in plain words; the same list underlines words in the guide while Learning mode is on', learnOnly: true },
  { id: 'guides', label: 'Useful sites', icon: 'fa-compass', title: 'Picked sites per game: official site and patch notes, wiki, Path of Building, poe.ninja, loot filters, build sites, videos' },
  { id: 'help', label: 'Using Orbhoarder', icon: 'fa-question-circle', title: 'How to use Orbhoarder: where everything is, the tools, hotkeys, FAQ' }
] as const satisfies readonly SubTabDef[]

const STATIC_SUBS: Partial<Record<ViewKey, readonly SubTabDef[]>> = {
  levelling: LEVELLING_TABS,
  mapping: MAPPING_TABS,
  league: LEAGUE_TABS,
  build: BUILD_TABS,
  craft: CRAFT_TABS,
  market: MARKET_TABS,
  trade: TRADE_TABS,
  learn: LEARN_TABS
}

// review 12 Dec 2026: sub-tabs that went away → where the same thing is now. A link,
// hotkey or saved place still naming one opens the new place instead of a blank view.
export const MOVED_SUBS: Readonly<Record<string, readonly [string, string]>> = {
  // 22 Dec 2026: the Friends tab went (Gerhard); build sync is Build → Build sync
  'friends/sharing': ['build', 'sync'],
  'friends/board': ['build', 'sync'],
  'friends/group': ['build', 'sync'],
  'friends/goals': ['build', 'sync'],
  'friends/activity': ['build', 'sync'],
  // cut list 22 Dec 2026 (Gerhard): these sub-tabs went
  'levelling/recipes': ['league', 'mechanics'],
  'mapping/split': ['mapping', 'session'],
  'craft/costs': ['craft', 'craft'],
  'market/ninja': ['market', 'watched'],
  'trade/site': ['trade', 'search'],
  'levelling/bench': ['league', 'mechanics'],
  // layout review 22 Dec 2026, step 3: Learn replaces Reference; the bell has the alerts
  'levelling/lab': ['levelling', 'trials'],
  'reference/recipes': ['league', 'mechanics'],
  'reference/help': ['learn', 'help'],
  'reference/alerts': ['alerts', 'list'],
  // layout review 22 Dec 2026, step 2: the League tab
  'reference/sheets': ['league', 'mechanics'],
  'reference/tracking': ['league', 'this'],
  'profit/content': ['league', 'rewards'],
  // step 4: Profit is gone (the Profit panel in game keeps its tools)
  'profit/advisor': ['mapping', 'advisor'],
  'profit/counter': ['market', 'counter'],
  'profit/gems': ['market', 'flips'],
  'profit/cards': ['market', 'flips'],
  'profit/dust': ['market', 'flips'],
  'market/bulk': ['trade', 'bulk'],
  // step 5: jewel tools are build tools
  'craft/timeless': ['build', 'jewels'],
  'craft/jewels': ['build', 'jewels']
}
export function movedSubTab (view: string, sub: string | undefined): { view: string, sub?: string } {
  const to = sub ? MOVED_SUBS[`${view}/${sub}`] : undefined
  return to ? { view: to[0], sub: to[1] } : { view, sub }
}

// every sub-tab of a top tab in the window, both games (poe1Only marked; panel-only
// sub-tabs such as Market → All prices left out)
export function allSubTabs (view: string): SubTabDef[] {
  return (STATIC_SUBS[view as ViewKey] ?? []).filter((t: SubTabDef) => !t.panelOnly)
}

// the sub-tabs shown for a game (same rule as SubTabView: never empty)
// learning: false hides the learnOnly ones, apart from keep (the one open now, so a link to it still works)
export function shownSubTabs<T extends SubTabDef> (all: readonly T[], game: Game | undefined, learning = true, keep?: string): T[] {
  const forLearning = learning ? [...all] : all.filter(t => !t.learnOnly || t.id === keep)
  if (game !== 'poe2') return forLearning
  const shown = forLearning.filter(t => !t.poe1Only)
  return shown.length ? shown : forLearning
}
export function subTabsFor (view: string, game: Game, learning = true): SubTabDef[] {
  return shownSubTabs(allSubTabs(view), game, learning)
}

// UI review 13 Dec 2026: the sub-tab a tab really shows for a saved one: the saved one
// when this game has it, else the first one shown (undefined: the tab has none)
export function shownSubTab (view: string, saved: string | undefined, game: Game): string | undefined {
  const shown = subTabsFor(view, game)
  return shown.some(t => t.id === saved) ? saved : shown[0]?.id
}

// Deathloom fork (4 Dec 2026): tab bar art from Orbhoarder's own icon set
// (renderer/public/icons, original art); unknown tabs get the plain glyph
export const TAB_ART: Record<string, string> = {
  overview: 'stash',
  levelling: 'levelling',
  mapping: 'map',
  league: 'league',
  build: 'build',
  craft: 'craft',
  market: 'market',
  trade: 'trade',
  learn: 'reference',
  settings: 'settings'
}
