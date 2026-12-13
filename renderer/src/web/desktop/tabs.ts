// Deathloom fork (app review wave S, 1 Dec 2026): every tab and sub-tab of the
// Orbhoarder window in one place. The window, Help's "Where is what", the tour and
// the "?" buttons all read these lists, and tests/help-index.test.mjs fails when a
// tab or sub-tab has no Help entry. Pure (no Vue, no Config).
import type { Game } from '@ipc/game'
import { profitTabsFor } from '../money/profit-tabs'

export interface ViewDef { key: string, label: string, icon: string, title: string }
// poe1Only: hidden while PoE2 is the active game
export interface SubTabDef { id: string, label: string, icon?: string, title?: string, poe1Only?: boolean }

// Deathloom fork (layout review, 27 Nov 2026): tabs named after what you are doing.
// Old tab names (Atlas, Lab, Trades, Board, Trade site, Help) still open their new
// place: view-route.ts
export const VIEWS = [
  { key: 'overview', label: 'All', icon: 'fa-th-large', title: 'Everything at once: Levelling, Mapping or Trader layout' },
  { key: 'levelling', label: 'Levelling', icon: 'fa-route', title: "Campaign guide, quest gems, gem swaps, the next passives and today's Lab" },
  { key: 'mapping', label: 'Mapping', icon: 'fa-globe', title: 'Atlas tree, This session (map timer, loot), Map mods, Farming and advisor (profit per hour, Top 3 strategies) and Loot split' },
  { key: 'build', label: 'Build', icon: 'fa-hammer', title: 'Gear, gems and tree of the active build, Build progress and Get a build' },
  { key: 'craft', label: 'Craft', icon: 'fa-flask', title: "Crafting simulator, Divine Orb re-roll odds, crafting costs, timeless jewel explorer and jewel finders (Megalomaniac, Watcher's Eye, Forbidden pair)" },
  { key: 'market', label: 'Market', icon: 'fa-chart-line', title: 'Prices: watched items, all poe.ninja prices, shopping and sell lists, bulk sell' },
  { key: 'profit', label: 'Profit', icon: 'fa-piggy-bank', title: 'Currency tools: strategy advisor, currency counter, gem levelling, divination card flips, disenchanting' },
  { key: 'trade', label: 'Trade', icon: 'fa-handshake', title: "Trading right now: whispers and ledger, Market search, GGG's trade site" },
  { key: 'friends', label: 'Friends', icon: 'fa-user-friends', title: "Friends' trade board, build sharing and your group's activity" },
  { key: 'web', label: 'Web', icon: 'fa-window-maximize', title: 'poe.ninja in the window: stash tracker (PoE1), builds, economy; sign in to poe.ninja there (Orbhoarder never sees the page)' },
  { key: 'reference', label: 'Reference', icon: 'fa-book', title: 'Cheat sheets, vendor and bench recipes, League (Thread planner, Viscera, Temple, Wombgifts, Challenges, checklist, recap), Recent alerts and Help' },
  { key: 'settings', label: 'Settings', icon: 'fa-cog', title: 'All Orbhoarder settings (same as Shift+Space → Settings)' }
] as const satisfies readonly ViewDef[]
export type ViewKey = typeof VIEWS[number]['key']

export const LEVELLING_TABS = [
  { id: 'guide', label: 'Guide', icon: 'fa-route', title: 'Campaign guide, quest gems, gem swaps and the next passives' },
  { id: 'lab', label: 'Lab', icon: 'fa-dungeon', title: "Today's labyrinth layouts on poelab.com (community site, shown as-is) and your run checklist", poe1Only: true }
  // review 12 Dec 2026: Bench recipes went (Reference → Recipes, Cheat sheets and the All tab
  // panel have them); a saved or linked Levelling → Bench opens Reference → Recipes (MOVED_SUBS)
] as const satisfies readonly SubTabDef[]

export const MAPPING_TABS = [
  { id: 'atlas', label: 'Atlas tree', icon: 'fa-globe', title: 'Your atlas tree builds: step along one, edit and share', poe1Only: true },
  { id: 'session', label: 'This session', icon: 'fa-stopwatch', title: 'Map timer, maps run and loot this session' },
  { id: 'mods', label: 'Map mods', icon: 'fa-skull-crossbones', title: 'Map mods to colour in the map check (the same as Settings → Maps)', poe1Only: true },
  // review 12 Dec 2026: "Farming" elsewhere (Profit panel, All tab) is the table alone;
  // this one also has the advisor's Top 3, so its label says so (id kept for saved places)
  { id: 'farm', label: 'Farming and advisor', icon: 'fa-seedling', title: "Profit per map and per hour, by strategy or league mechanic, under the Strategy advisor's Top 3 right now" },
  { id: 'split', label: 'Loot split', icon: 'fa-users', title: 'Party loot split: who gets what of a drop, as a line for party chat' }
] as const satisfies readonly SubTabDef[]

export const BUILD_TABS = [
  { id: 'build', label: 'Gear, gems and tree', icon: 'fa-hammer', title: 'Gear, gems and tree of the active build' },
  { id: 'progress', label: 'Progress', icon: 'fa-tasks', title: 'Build progress: tree step, gem and gear ticks, Upgrade finder, Jewel finders, Boss readiness' },
  { id: 'get', label: 'Get a build', icon: 'fa-file-import', title: "Import a build, build sites for the game you play (PoE1 or PoE2) and friends' builds" }
] as const satisfies readonly SubTabDef[]

// PoE2: crafting costs (PoE1 crafting currency) and timeless jewels use PoE1 data; the simulator has a PoE2 version (13 Dec 2026)
// use PoE1 data; Divine re-roll and the jewel finders work in both
export const CRAFT_TABS = [
  { id: 'craft', label: 'Crafting simulator', icon: 'fa-dice', title: 'Crafting simulator: try a craft on an item step by step' },
  { id: 'divine', label: 'Divine re-roll', icon: 'fa-percentage', title: 'Odds of hitting the rolls you want with Divine Orbs' },
  { id: 'costs', label: 'Crafting costs', icon: 'fa-coins', title: "Crafting currency prices with a week's trend, and what your craft costs", poe1Only: true },
  { id: 'timeless', label: 'Timeless jewels', icon: 'fa-gem', title: 'Timeless jewel explorer: seeds and what they give in your sockets', poe1Only: true },
  // review 12 Dec 2026: in PoE2 too (Megalomaniac by name), like under Build → Progress
  { id: 'jewels', label: 'Jewel finders', icon: 'fa-search', title: "Megalomaniac, Watcher's Eye and Forbidden pair searches for your build (also Build → Progress)" }
] as const satisfies readonly SubTabDef[]

export const MARKET_TABS = [
  { id: 'watched', label: 'Watched', icon: 'fa-star', title: 'Items you watch: a week of prices and price alerts' },
  { id: 'all', label: 'All prices', icon: 'fa-coins', title: 'Every poe.ninja price: risers, fallers, outlook' },
  { id: 'shop', label: 'Shopping', icon: 'fa-shopping-cart', title: 'What your build still needs (uniques and gems) and what it costs' },
  { id: 'sell', label: 'Sell list', icon: 'fa-tags', title: 'What you plan to sell: value now and whether to wait' },
  { id: 'bulk', label: 'Bulk sell', icon: 'fa-boxes', title: 'Bulk ratios: poe.ninja vs the Currency Exchange, copy a WTS line' }
] as const satisfies readonly SubTabDef[]

export const TRADE_TABS = [
  { id: 'whispers', label: 'Whispers and ledger', icon: 'fa-handshake', title: 'Trade whispers and a ledger of what you bought and sold' },
  { id: 'search', label: 'Search', icon: 'fa-search-dollar', title: 'Market search: who sells an item, cheapest first' },
  { id: 'site', label: 'Trade site', icon: 'fa-store', title: "GGG's official trade site (sign in on GGG's own page; Orbhoarder never sees your login)" }
] as const satisfies readonly SubTabDef[]

export const FRIENDS_TABS = [
  { id: 'board', label: 'Board', icon: 'fa-people-carry', title: "Friends' trade board: give away, sell to and ask your group" },
  { id: 'sharing', label: 'Build sharing', icon: 'fa-cloud', title: 'Share builds with your group, PoE1 and PoE2 (Discord or GitHub sign-in)' },
  // N13: one line per thing your group did
  // N12, N14: race card and friends' Shopping lists (opt-in, through build sharing)
  { id: 'group', label: 'Group', icon: 'fa-flag-checkered', title: 'League race card and what friends still need (shared through build sharing, opt-in)' },
  // league goal board: goals and progress for the group, entered by hand
  { id: 'goals', label: 'Goals', icon: 'fa-bullseye', title: "League goals for your group and everyone's progress (entered by hand; shared through build sharing or a share string)" },
  { id: 'activity', label: 'Activity', icon: 'fa-stream', title: "Friends' activity: board posts and replies, builds your Pulls brought in" }
] as const satisfies readonly SubTabDef[]

export const REFERENCE_TABS = [
  { id: 'sheets', label: 'Cheat sheets', icon: 'fa-book', title: 'League mechanics: Covens, Betrayal, Heist, Delve, Sanctum, map mechanics (PoE2: ascendancy trials, Ritual, Breach, Delirium, Expedition, Abyss, atlas)' },
  { id: 'recipes', label: 'Recipes', icon: 'fa-balance-scale', title: 'Vendor recipes and the campaign bench recipes', poe1Only: true },
  // wave R: "League" (id kept so saved places stay): every league planner in one place
  { id: 'tracking', label: 'League', icon: 'fa-flag', title: 'This league: Thread planner, Viscera, Temple, Wombgifts, Challenges, league checklist and league recap (PoE2: league recap)' },
  // N18: every toast and callout of the last 7 days in one list
  { id: 'alerts', label: 'Recent alerts', icon: 'fa-bell', title: 'Recent alerts: trade whispers, price alerts, map warnings, PoB problems, friends\' board matches, patch notes' },
  { id: 'help', label: 'Help', icon: 'fa-question-circle', title: 'How to use Orbhoarder, where to get a build, FAQ' }
] as const satisfies readonly SubTabDef[]

// Profit's sub-tabs come from profit-tabs.ts (they differ per game and per place)
const STATIC_SUBS: Partial<Record<ViewKey, readonly SubTabDef[]>> = {
  levelling: LEVELLING_TABS,
  mapping: MAPPING_TABS,
  build: BUILD_TABS,
  craft: CRAFT_TABS,
  market: MARKET_TABS,
  trade: TRADE_TABS,
  friends: FRIENDS_TABS,
  reference: REFERENCE_TABS
}

// review 12 Dec 2026: sub-tabs that went away → where the same thing is now. A link,
// hotkey or saved place still naming one opens the new place instead of a blank view.
export const MOVED_SUBS: Readonly<Record<string, readonly [string, string]>> = {
  'levelling/bench': ['reference', 'recipes']
}
export function movedSubTab (view: string, sub: string | undefined): { view: string, sub?: string } {
  const to = sub ? MOVED_SUBS[`${view}/${sub}`] : undefined
  return to ? { view: to[0], sub: to[1] } : { view, sub }
}

// every sub-tab of a top tab, both games (poe1Only marked)
export function allSubTabs (view: string): SubTabDef[] {
  if (view === 'profit') {
    const poe2 = new Set(profitTabsFor('poe2', 'tab').map(t => t.id))
    return profitTabsFor('poe1', 'tab').map(t => ({ id: t.id, label: t.label, title: t.title, poe1Only: !poe2.has(t.id) }))
  }
  return [...(STATIC_SUBS[view as ViewKey] ?? [])]
}

// the sub-tabs shown for a game (same rule as SubTabView: never empty)
export function subTabsFor (view: string, game: Game): SubTabDef[] {
  const all = allSubTabs(view)
  if (game !== 'poe2') return all
  const shown = all.filter(t => !t.poe1Only)
  return shown.length ? shown : all
}

// Deathloom fork (4 Dec 2026): tab bar art from Orbhoarder's own icon set
// (renderer/public/icons, original art); unknown tabs get the plain glyph
export const TAB_ART: Record<string, string> = {
  overview: 'stash',
  levelling: 'levelling',
  mapping: 'map',
  build: 'build',
  craft: 'craft',
  market: 'market',
  profit: 'profit',
  trade: 'trade',
  friends: 'friends',
  web: 'web',
  reference: 'reference',
  settings: 'settings'
}
