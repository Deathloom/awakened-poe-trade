// Deathloom fork (W15, 3 Dec 2026): module Switchboard. Turn a whole tool off and
// its hotkeys are not registered at all (the key goes to the game) and its
// background checks stop. Presets switch several at once. Same for PoE1 and PoE2.
// Pure (types only): unit-tested in tests/modules.test.mjs.
import type { ShortcutAction } from '@ipc/types'

export type ModuleId = 'price' | 'item' | 'scan' | 'build' | 'levelling' | 'mapping' | 'trade' | 'friends' | 'filter' | 'chat' | 'patch'

export interface ModuleDef {
  id: ModuleId
  label: string
  // what turning it off stops
  off: string
}

export const MODULES: readonly ModuleDef[] = [
  { id: 'price', label: 'Price and map check', off: 'the Check key (Ctrl+D and its hold / locked keys)' },
  { id: 'item', label: 'Item info keys', off: 'wiki, poedb, Craft of Exile, find similar and item info keys' },
  { id: 'scan', label: 'Screen scans', off: 'Scan, map scan, essence scan and Heist gem keys (nothing reads the screen)' },
  { id: 'build', label: 'Build', off: 'Build, Tree map, Build progress, Tree over the game and Path of Building keys' },
  // 12 Dec 2026 (review item 11): split from Build so the Mapper preset can drop the
  // guide but keep Build and the tree map, which its Mapping layout opens
  { id: 'levelling', label: 'Levelling guide', off: 'the Levelling guide key' },
  { id: 'mapping', label: 'Mapping', off: 'Atlas tree, This session and delve grid keys' },
  { id: 'trade', label: 'Trading', off: 'Trade companion, Market, Market overview, Market search, Profit and Cheat sheets keys' },
  { id: 'friends', label: 'Friends', off: "Friends' trade board keys, its check for new matches and group sharing every few minutes" },
  { id: 'filter', label: 'Loot filter', off: 'the loot filter rule key' },
  { id: 'chat', label: 'Chat and search keys', off: 'chat command keys and stash / vendor search string keys' },
  { id: 'patch', label: 'Patch notes check', off: "the check of GGG's forum for new patch notes" }
]

export const MODULE_IDS: readonly ModuleId[] = MODULES.map(m => m.id)

export type ModulePresetId = 'all' | 'mapper' | 'levelling' | 'trader' | 'price'

// which modules each preset leaves ON. Each preset keeps every module whose keys open
// a panel of its ready-made All-tab layout (desktop/all-panels.ts, PRESET_LAYOUT
// below), in both games: Mapping opens Build, Tree map and Cheat sheets; Levelling
// opens the guide, Tree map, Build progress, Trade companion and Cheat sheets.
const PRESET_ON: Record<ModulePresetId, readonly ModuleId[]> = {
  all: MODULE_IDS,
  mapper: ['price', 'item', 'scan', 'build', 'mapping', 'trade', 'friends', 'filter', 'chat', 'patch'],
  levelling: ['price', 'item', 'build', 'levelling', 'trade', 'friends', 'filter', 'chat', 'patch'],
  trader: ['price', 'item', 'trade', 'friends', 'chat', 'patch'],
  price: ['price']
}

// the All-tab layout preset that goes with a Switchboard preset (none for all / price)
export const PRESET_LAYOUT: Partial<Record<ModulePresetId, 'levelling' | 'mapping' | 'trader'>> = {
  mapper: 'mapping',
  levelling: 'levelling',
  trader: 'trader'
}

export const MODULE_PRESETS: ReadonlyArray<{ id: ModulePresetId, label: string, title: string }> = [
  { id: 'all', label: 'Everything', title: 'Every tool on (default)' },
  { id: 'mapper', label: 'Mapper', title: 'Everything except the Levelling guide' },
  { id: 'levelling', label: 'Levelling', title: 'Everything except screen scans and mapping' },
  { id: 'trader', label: 'Trader', title: 'Check, item info, trading, friends and chat' },
  { id: 'price', label: 'Price check only', title: 'Only the Check key; everything else off' }
]

// modules a preset turns off (what is saved in the settings)
export function presetOff (id: ModulePresetId): ModuleId[] {
  const on = new Set(PRESET_ON[id])
  return MODULE_IDS.filter(m => !on.has(m))
}

// the preset the saved list matches, if any
export function matchingPreset (off: readonly string[] | undefined): ModulePresetId | null {
  const mine = new Set(cleanOff(off))
  for (const p of MODULE_PRESETS) {
    const o = presetOff(p.id)
    if (o.length === mine.size && o.every(m => mine.has(m))) return p.id
  }
  return null
}

// unknown ids (from a newer version) dropped, no repeats
export function cleanOff (off: readonly unknown[] | undefined): ModuleId[] {
  if (!Array.isArray(off)) return []
  const known = new Set<string>(MODULE_IDS)
  return [...new Set(off.filter((m): m is ModuleId => typeof m === 'string' && known.has(m)))]
}

// Saved before the Levelling guide had its own module (12 Dec 2026): Build off also
// turned the guide key off, so it stays off. Runs once (pob.modulesV2).
export function upgradeModulesOff (off: readonly unknown[] | undefined): ModuleId[] | undefined {
  if (!Array.isArray(off)) return undefined
  const clean = cleanOff(off)
  return clean.includes('build') && !clean.includes('levelling') ? [...clean, 'levelling'] : clean
}

// the module of an All-tab panel's hotkey (null = always on)
export function moduleOfPanel (panel: string): ModuleId | null {
  return PANEL_MODULE[panel] ?? null
}

export function moduleOn (off: readonly string[] | undefined, id: ModuleId): boolean {
  return !off?.includes(id)
}

const PANEL_MODULE: Record<string, ModuleId> = {
  gear: 'build',
  guide: 'levelling',
  tree: 'build',
  progress: 'build',
  atlas: 'mapping',
  session: 'mapping',
  trades: 'trade',
  market: 'trade',
  overview: 'trade',
  search: 'trade',
  money: 'trade',
  cheats: 'trade',
  board: 'friends'
}

const EVENT_MODULE: Record<string, ModuleId> = {
  'pob-gear': 'build',
  'campaign-guide': 'levelling',
  'open-pob': 'build',
  'tree-overlay': 'build',
  'trade-companion': 'trade',
  'market-search': 'trade',
  'trade-board': 'friends',
  'delve-grid': 'mapping'
}

const COPY_MODULE: Record<string, ModuleId> = {
  'price-check': 'price',
  'item-check': 'item',
  'open-wiki': 'item',
  'open-craft-of-exile': 'item',
  'open-poedb': 'item',
  'search-similar': 'item',
  'loot-filter': 'filter',
  'board-post': 'friends',
  'value-bag': 'price'
}

// The module a hotkey belongs to; null = always on (overlay key, clicks back, unknown)
export function moduleOfAction (a: ShortcutAction['action']): ModuleId | null {
  switch (a.type) {
    case 'copy-item': return COPY_MODULE[a.target] ?? null
    case 'ocr-text': return 'scan'
    case 'stash-search':
    case 'paste-in-chat': return 'chat'
    case 'trigger-event':
      if (a.target.startsWith('panel:')) return PANEL_MODULE[a.target.slice(6)] ?? null
      return EVENT_MODULE[a.target] ?? null
    default: return null
  }
}

// hotkeys of switched-off modules left out (never registered)
export function filterActions (actions: ShortcutAction[], off: readonly string[] | undefined): ShortcutAction[] {
  if (!off?.length) return actions
  return actions.filter(e => {
    const m = moduleOfAction(e.action)
    return m === null || !off.includes(m)
  })
}
