// Deathloom fork (app review wave R, 1 Dec 2026): Profit's sub-tabs per game and
// per place. Pure (unit-tested in tests/logic.test.mjs).
//   tab   = the Orbhoarder window's Profit tab: currency tools only (Loot split and
//           Farming live on Mapping, Crafting costs on Craft, the league planners
//           on Reference → League)
//   panel = the Profit panel (overlay, in game, All tab): also Loot split and
//           Farming, so they stay a hotkey away while you play
import type { Game } from '@ipc/game'

export interface ProfitTabDef {
  id: 'advisor' | 'content' | 'gems' | 'counter' | 'cards' | 'dust' | 'split' | 'farm'
  label: string
  title: string
  // UI review 13 Dec 2026: hover text while PoE2 is played, where it differs
  titlePoe2?: string
  icon?: string
  // PoE2 has no poe.ninja gem levels, divination cards or disenchanting
  poe1Only?: boolean
  // only in the panel (their window home is Mapping, or League for Content value)
  panelOnly?: boolean
}
export type ProfitTab = ProfitTabDef['id']

export const PROFIT_TABS: readonly ProfitTabDef[] = [
  // Strategy advisor (3 Dec 2026): first, both games and places
  // UI review 13 Dec 2026: canonical names (Strategy advisor, Gem levelling, Div card flips)
  { id: 'advisor', label: 'Strategy advisor', icon: 'fa-compass', title: 'Which farming strategy makes the most currency now (poe.ninja prices and your own runs)', titlePoe2: 'Which PoE2 farming strategy makes the most exalted now (guide estimates priced with poe.ninja, then your own runs)' },
  // Content value (3 Dec 2026): rewards of a content (Inscribed Ultimatums first) by
  // profit, with how to get them; PoE2 shows a note until it has a list
  // layout review 22 Dec 2026 (step 2): in the window it is League → Rewards; the panel keeps it
  { id: 'content', label: 'Content value', icon: 'fa-scroll', title: 'What each reward of a content is worth today and how to farm it (poe.ninja; also League → Rewards in the Orbhoarder window)', titlePoe2: 'PoE2 content rewards priced today: Breach, Essences, Delirium, Ritual, Expedition, Abyss, Runes and Soul Cores, tablets, relics (also League → Rewards)', panelOnly: true },
  { id: 'gems', label: 'Gem levelling', icon: 'fa-gem', title: 'Gem levelling profit: buy level 1, sell levelled (poe.ninja)', poe1Only: true },
  { id: 'counter', label: 'Currency counter', icon: 'fa-calculator', title: "What your typed stash counts are worth at today's poe.ninja prices" },
  { id: 'cards', label: 'Div card flips', icon: 'fa-clone', title: 'Divination card sets vs their reward (poe.ninja)', poe1Only: true },
  { id: 'dust', label: 'Disenchant', icon: 'fa-magic', title: 'Uniques by Thaumaturgic Dust per chaos', poe1Only: true },
  { id: 'split', label: 'Loot split', icon: 'fa-users', title: 'Party loot split (also Mapping → Loot split in the Orbhoarder window)', panelOnly: true },
  { id: 'farm', label: 'Farming', icon: 'fa-seedling', title: "Profit per map and per hour (also Mapping → Farming in the Orbhoarder window, with the Strategy advisor's Top 3)", panelOnly: true }
]

export function profitTabsFor (game: Game, where: 'tab' | 'panel'): ProfitTabDef[] {
  return PROFIT_TABS.filter(t => (game === 'poe1' || !t.poe1Only) && (where === 'panel' || !t.panelOnly))
}
