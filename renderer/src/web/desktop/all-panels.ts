// Deathloom fork (app review wave S2, 1 Dec 2026): the panels the All tab can show
// and its ready-made layouts (Levelling, Mapping, Trader), per game. Pure (no Vue,
// no Config): unit-tested in tests/help-index.test.mjs. all-layout.ts keeps the
// saved layouts; AllLayout.vue draws them.
import type { Game } from '@ipc/game'
import type { PanelKey } from '@ipc/types'
import { PANEL_NAMES } from './panel-names'

export type AllPanelId =
  'gear' | 'guide' | 'trades' | 'market' | 'overview' | 'search' | 'tree' | 'atlas' | 'session' | 'board' | 'cheats' | 'money' | 'progress' |
  // wave S2: tools that were only reachable inside a tab
  'pace' | 'lab' | 'bench' | 'farm' | 'mods' | 'boss' | 'split' | 'alerts' | 'divine' | 'bulk' |
  // 100 ideas #55: Learn progress for new players
  'learn' |
  // 100 ideas #85: your own notes per league
  'notes'

export interface AllPanelDef {
  id: AllPanelId
  label: string
  icon: string
  // panels with a "Orbhoarder window" toggle in Settings → Panels → Where panels show
  settingsKey?: PanelKey
  // only offered and shown while PoE1 is the active game
  poe1Only?: boolean
}

// Trade site is left out on purpose: it is one live page (stays signed in and
// keeps its place), so it lives on its own tab. In the order of the window's tabs.
export const ALL_PANELS: AllPanelDef[] = [
  { id: 'guide', label: PANEL_NAMES.guide, icon: 'fa-route', settingsKey: 'guide' },
  { id: 'pace', label: 'Levelling pace', icon: 'fa-flag-checkered', poe1Only: true },
  { id: 'lab', label: 'Labyrinth', icon: 'fa-dungeon', poe1Only: true },
  { id: 'bench', label: 'Bench recipes', icon: 'fa-hammer', poe1Only: true },
  { id: 'atlas', label: PANEL_NAMES.atlas, icon: 'fa-globe', settingsKey: 'atlas', poe1Only: true },
  { id: 'session', label: PANEL_NAMES.session, icon: 'fa-stopwatch', settingsKey: 'session' },
  { id: 'mods', label: 'Map mods', icon: 'fa-skull-crossbones', poe1Only: true },
  { id: 'farm', label: 'Farming', icon: 'fa-seedling' },
  { id: 'split', label: 'Loot split', icon: 'fa-users' },
  { id: 'gear', label: PANEL_NAMES.gear, icon: 'fa-hammer', settingsKey: 'gear' },
  { id: 'tree', label: PANEL_NAMES.tree, icon: 'fa-project-diagram', settingsKey: 'tree' },
  // Q17: tree step + gems + gear ticks, Upgrade finder, Jewel finders, Boss readiness
  { id: 'progress', label: PANEL_NAMES.progress, icon: 'fa-tasks', settingsKey: 'progress' },
  { id: 'boss', label: 'Boss readiness', icon: 'fa-skull' },
  { id: 'divine', label: 'Divine re-roll', icon: 'fa-percentage' },
  { id: 'market', label: PANEL_NAMES.market, icon: 'fa-chart-line', settingsKey: 'market' },
  { id: 'alerts', label: 'Price alerts', icon: 'fa-bell' },
  { id: 'bulk', label: 'Bulk sell', icon: 'fa-boxes' },
  { id: 'money', label: PANEL_NAMES.money, icon: 'fa-piggy-bank', settingsKey: 'money' },
  { id: 'trades', label: PANEL_NAMES.trades, icon: 'fa-handshake', settingsKey: 'trades' },
  { id: 'search', label: PANEL_NAMES.search, icon: 'fa-search', settingsKey: 'search' },
  { id: 'board', label: PANEL_NAMES.board, icon: 'fa-people-carry', settingsKey: 'board' },
  { id: 'cheats', label: PANEL_NAMES.cheats, icon: 'fa-book', settingsKey: 'cheats' },
  { id: 'learn', label: 'Learn progress', icon: 'fa-graduation-cap' },
  { id: 'notes', label: 'League notes', icon: 'fa-sticky-note' }
]
export const ALL_PANEL_IDS: ReadonlySet<string> = new Set(ALL_PANELS.map(p => p.id))

export function allPanelDef (id: AllPanelId): AllPanelDef {
  return ALL_PANELS.find(p => p.id === id)!
}

export function panelForGame (id: AllPanelId, game: Game): boolean {
  return game !== 'poe2' || !allPanelDef(id).poe1Only
}

// Deathloom fork (Gerhard 12 Dec 2026: "can no longer follow the passive tree step
// by step"): the tree map, Build progress and Lab trials step along the levelling
// plan, which only the levelling planner (PobNext) loads. PoE1's Levelling guide
// panel has the planner in it; PoE2's is the campaign guide alone. So in PoE2 the
// planner runs hidden whenever one of those panels shows, guide or not.
export function guideRunsPlanner (game: Game): boolean {
  return game !== 'poe2'
}
// shows(id): the panel is in the layout and shown in this window
export function needsHiddenPlanner (shows: (id: AllPanelId) => boolean, game: Game): boolean {
  const wants = shows('tree') || shows('progress') || shows('lab')
  return wants && !(guideRunsPlanner(game) && shows('guide'))
}

export interface LayoutItem { id: AllPanelId, h: number }
export interface LayoutCol { w: number, items: LayoutItem[] }
export interface AllLayout { v: 1, cols: LayoutCol[] }

export type PresetId = 'levelling' | 'mapping' | 'trader' | 'newplayer'
export const PRESETS: ReadonlyArray<{ id: PresetId, label: string, title: string }> = [
  { id: 'levelling', label: 'Levelling', title: 'Levelling guide big, tree map, Build progress, Levelling pace, Labyrinth and bench recipes (PoE1), Whispers and ledger and cheat sheets' },
  { id: 'mapping', label: 'Mapping', title: 'Gear, gems and tree and the tree map; This session, Map mods (PoE2: Boss readiness) and Farming; Atlas tree (PoE2: Build progress), cheat sheets and price alerts' },
  { id: 'trader', label: 'Trader', title: 'Whispers and ledger, price alerts, Market search, Market and Bulk sell' },
  // 100 ideas #51
  { id: 'newplayer', label: 'New player', title: 'Levelling guide, Learn progress (your next step, Start here, lessons, tours), cheat sheets and Whispers and ledger' }
]

type Spec = Array<[number, Array<[AllPanelId, number]>]>
const make = (spec: Spec): AllLayout => ({ v: 1, cols: spec.map(([w, items]) => ({ w, items: items.map(([id, h]) => ({ id, h })) })) })

// App review (Gerhard accepted the proposal's defaults, 1 Dec 2026).
// Levelling, in order of use: guide big, tree map with the next passives, build
// progress (gem/gear ticks), pace; Lab and bench recipes (PoE1), trades small and
// the cheat sheets. No Market or Atlas tree before maps. Quest gems and gem swaps
// are part of the Levelling guide panel (same planner).
const LEVELLING: Record<Game, Spec> = {
  poe1: [
    [0.38, [['guide', 1]]],
    [0.32, [['tree', 0.45], ['progress', 0.35], ['pace', 0.2]]],
    [0.3, [['lab', 0.25], ['bench', 0.25], ['trades', 0.2], ['cheats', 0.3]]]
  ],
  poe2: [
    [0.4, [['guide', 1]]],
    [0.32, [['tree', 0.55], ['progress', 0.45]]],
    [0.28, [['trades', 0.35], ['cheats', 0.65]]]
  ]
}

// Mapping (Gerhard, 10 Dec 2026): Build and the tree map on the left, This
// session in the middle with the two panels used on every map, the atlas tree
// and cheat sheets on the right. Middle picks: Map mods (is this map safe for my
// build) and Farming (profit per map, what this strategy makes) in PoE1; PoE2 has
// no Map mods or atlas tree panel yet, so Farming and Boss readiness (is the
// build ready for this tier's bosses). Trades, alerts and Loot split are one
// click away (Add panel). Saved Mapping layouts are not touched.
// 11 Dec (Gerhard agreed): the trees taller (maps you look at), Map mods shorter
// (mostly a set-up list), and a thin Price alerts strip under the cheat sheets.
const MAPPING: Record<Game, Spec> = {
  poe1: [
    [0.34, [['gear', 0.45], ['tree', 0.55]]],
    [0.33, [['session', 0.45], ['mods', 0.25], ['farm', 0.3]]],
    [0.33, [['atlas', 0.55], ['cheats', 0.35], ['alerts', 0.1]]]
  ],
  // PoE2 (Gerhard 11 Dec, PoE2 1.0: "match the PoE1 mapping layout"): the same
  // columns, sizes and order as PoE1. PoE2 has no Map mods or Atlas tree panel
  // yet, so Boss readiness takes the Map mods slot and Build progress the
  // Atlas tree slot.
  poe2: [
    [0.34, [['gear', 0.45], ['tree', 0.55]]],
    [0.33, [['session', 0.45], ['boss', 0.25], ['farm', 0.3]]],
    [0.33, [['progress', 0.55], ['cheats', 0.35], ['alerts', 0.1]]]
  ]
}

// Trader: the same in both games
const TRADER: Spec = [
  [0.34, [['trades', 0.7], ['alerts', 0.3]]],
  [0.33, [['search', 1]]],
  [0.33, [['market', 0.6], ['bulk', 0.4]]]
]

// 100 ideas #51: New player, the same in both games: the guide big, your next step and
// progress beside it, cheat sheets and trades under it
const NEW_PLAYER: Spec = [
  [0.42, [['guide', 1]]],
  [0.3, [['learn', 0.55], ['cheats', 0.45]]],
  [0.28, [['progress', 0.6], ['trades', 0.4]]]
]

export function presetLayout (preset: PresetId, game: Game): AllLayout {
  const g: Game = game === 'poe2' ? 'poe2' : 'poe1'
  return make(preset === 'trader' ? TRADER : preset === 'newplayer' ? NEW_PLAYER : preset === 'mapping' ? MAPPING[g] : LEVELLING[g])
}
