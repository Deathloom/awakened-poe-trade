// Deathloom fork: where each panel shows (Settings → Panels →
// Where panels show). In game (HUD) is pob.hud.<panel>; this covers the
// Shift+Space overlay and the Orbhoarder window's All tab.

import { computed } from 'vue'
import type { PanelKey, HudPanel } from '@ipc/types'
import { AppConfig, type Config } from '@/web/Config'
import { POE1_ONLY_PANELS, POE1_ONLY_VIEWS } from '@ipc/game'
import { PANEL_HINTS, PANEL_NAMES } from './panel-names'

// Deathloom fork (layout review step 6): in the order of the window's tabs; tab = the
// Orbhoarder window tab the panel lives on (Settings → Panels shows it)
export const PANELS: Array<{ key: PanelKey, label: string, hint: string, hud?: HudPanel, overlay: boolean, window: boolean, view: string, tab: string }> = [
  { key: 'guide', label: PANEL_NAMES.guide, hint: PANEL_HINTS.guide, hud: 'guide', overlay: true, window: true, view: 'levelling', tab: 'Levelling' },
  { key: 'atlas', label: PANEL_NAMES.atlas, hint: PANEL_HINTS.atlas, hud: 'atlas', overlay: true, window: true, view: 'atlas', tab: 'Mapping' },
  { key: 'session', label: PANEL_NAMES.session, hint: PANEL_HINTS.session, hud: 'session', overlay: true, window: true, view: 'session', tab: 'Mapping' },
  { key: 'gear', label: PANEL_NAMES.gear, hint: PANEL_HINTS.gear, hud: 'gear', overlay: true, window: true, view: 'build', tab: 'Build' },
  { key: 'tree', label: PANEL_NAMES.tree, hint: PANEL_HINTS.tree, hud: 'tree', overlay: true, window: true, view: 'build', tab: 'Build' },
  { key: 'progress', label: PANEL_NAMES.progress, hint: PANEL_HINTS.progress, hud: 'progress', overlay: false, window: true, view: 'progress', tab: 'Build' },
  { key: 'market', label: PANEL_NAMES.market, hint: PANEL_HINTS.market, hud: 'market', overlay: true, window: true, view: 'market', tab: 'Market' },
  { key: 'money', label: PANEL_NAMES.money, hint: PANEL_HINTS.money, hud: 'money', overlay: true, window: true, view: 'profit', tab: 'Profit' },
  { key: 'trades', label: PANEL_NAMES.trades, hint: PANEL_HINTS.trades, hud: 'trades', overlay: true, window: true, view: 'trades', tab: 'Trade' },
  { key: 'search', label: PANEL_NAMES.search, hint: PANEL_HINTS.search, hud: 'search', overlay: true, window: true, view: 'search', tab: 'Trade' },
  { key: 'board', label: PANEL_NAMES.board, hint: PANEL_HINTS.board, hud: 'board', overlay: true, window: true, view: 'board', tab: 'Friends' },
  { key: 'cheats', label: PANEL_NAMES.cheats, hint: PANEL_HINTS.cheats, hud: 'cheats', overlay: true, window: true, view: 'reference', tab: 'Reference' }
]

// Deathloom fork (wave 6): panels and window tabs that only work for PoE1 (PoB
// builds, PoE1 campaign / atlas / league planners, poe.ninja PoE1 prices). Hidden
// everywhere (overlay, in game, window) while PoE2 is the active game.
export { POE1_ONLY_PANELS, POE1_ONLY_VIEWS }

export function isPoe2 (): boolean {
  return (AppConfig() as Config | null)?.game === 'poe2'
}

export function hiddenForGame (key: string): boolean {
  return isPoe2() && POE1_ONLY_PANELS.has(key)
}

export function inOverlay (key: PanelKey): boolean {
  return !hiddenForGame(key) && AppConfig().pob?.panels?.[key]?.overlay !== false
}

export function inWindow (key: PanelKey): boolean {
  return !hiddenForGame(key) && AppConfig().pob?.panels?.[key]?.window !== false
}

export function useInOverlay (key: PanelKey) {
  return computed(() => inOverlay(key))
}
