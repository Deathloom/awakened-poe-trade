// Deathloom fork (new-player mode, first cut, 22 Dec 2026): Learn → Start here. One
// checklist from "which game and league" to "first trade", per game. Steps tick by
// themselves where Orbhoarder can see it (league picked, character level and maps
// from the game log, a price check, a trade in the ledger), else by hand. Each step
// links to the tool that does it. Pure parts here; StartHere.vue gathers the facts.
import type { Game } from '@ipc/game'

export const START_TICKS_KEY = 'orbhoarder-local.start-here.v1'

export interface StartFacts {
  // when these were read (the page reads them again now and then)
  at?: number
  league: boolean
  charLevel: number
  priceChecks: number
  maps: number
  trades: number
}

export interface StartStep {
  id: string
  label: string
  how: string
  // 'view/sub' or 'settings/<page>' to open
  go?: string
  auto?: (f: StartFacts) => boolean
}

const MAP = (g: Game) => g === 'poe2' ? 'waystone' : 'map'

export function startSteps (game: Game | undefined): StartStep[] {
  const g: Game = game === 'poe2' ? 'poe2' : 'poe1'
  return [
    { id: 'league', label: 'Pick the game and league', how: 'Leagues are fresh starts every few months; Standard is forever. Trade league if you want to trade, Solo Self-Found if not. Orbhoarder needs the league for prices.', go: 'settings/general', auto: f => f.league },
    { id: 'starter', label: 'Pick a starter build', how: 'A build made for a new league start, with a guide. Get a build lists build sites and starters for this game.', go: 'build/get' },
    { id: 'load', label: 'Load it into Path of Building', how: 'Import the build code or link; Orbhoarder then shows your gear, gems and passive tree next to every item.', go: 'build/build' },
    { id: 'guide', label: 'Follow the Levelling guide', how: g === 'poe2' ? 'The campaign guide moves on as you enter zones.' : 'The campaign guide moves on as you enter zones, with quest gems, gem swaps and the next passives.', go: 'levelling/guide', auto: f => f.charLevel >= 2 },
    { id: 'filter', label: 'Set a loot filter', how: 'A loot filter hides junk and makes good drops stand out. Settings → Loot filter can add one; FilterBlade makes your own.', go: 'settings/filter' },
    { id: 'level12', label: 'Reach level 12', how: 'Around the end of act 1. Keep your gems linked and your flasks full.', go: 'levelling/guide', auto: f => f.charLevel >= 12 },
    { id: 'price', label: 'Price check an item', how: 'Hover an item in game and press the Check key (Ctrl+D): Orbhoarder shows what it is worth.', go: 'learn/help', auto: f => f.priceChecks > 0 },
    { id: 'currency', label: 'Know the currencies that matter', how: g === 'poe2' ? 'Exalted Orbs are small change, Divine Orbs are big money. Market → Watched follows their prices.' : 'Chaos Orbs are small change, Divine Orbs are big money. Market → Watched follows their prices.', go: 'market/watched' },
    { id: 'resists', label: 'Cap your resistances', how: 'After the campaign, enemies hit harder: keep fire, cold and lightning resistance at 75%. Build → Build progress shows what you have.', go: 'build/progress' },
    { id: 'maps', label: `Run your first ${MAP(g)}`, how: g === 'poe2' ? 'Waystones open the endgame atlas. Mapping → This session times each run and counts your loot.' : 'Maps open the endgame atlas. Mapping → This session times each map and counts your loot.', go: 'mapping/session', auto: f => f.maps > 0 },
    { id: 'trade', label: 'Make your first trade', how: 'Buy or sell with another player. Whispers and ledger keeps each trade; never trade outside the game window.', go: 'trade/whispers', auto: f => f.trades > 0 }
  ]
}

export function parseTicks (raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 50) : []
  } catch { return [] }
}

export function toggleTick (ticks: readonly string[], id: string): string[] {
  return ticks.includes(id) ? ticks.filter(t => t !== id) : [...ticks, id]
}

export interface StepState extends StartStep { done: boolean, byGame: boolean }

// a step is done when it ticked by itself or you ticked it
export function stepStates (steps: readonly StartStep[], facts: StartFacts, ticks: readonly string[]): StepState[] {
  return steps.map(s => {
    const byGame = s.auto?.(facts) === true
    return { ...s, done: byGame || ticks.includes(s.id), byGame }
  })
}

export function progressText (states: readonly StepState[]): string {
  const n = states.filter(s => s.done).length
  return `${n} of ${states.length} done`
}

// 100 ideas #60: ticks kept per character (each one starts its own list); a character
// with no list yet starts from the game's old shared list, so nothing ticked is lost
export function charTicksKey (base: string, char: string | null | undefined): string {
  const c = (char ?? '').trim().slice(0, 40)
  return c ? `${base}.char.${c}` : base
}
export function ticksFor (perChar: string | null, shared: string | null): string[] {
  return perChar != null ? parseTicks(perChar) : parseTicks(shared)
}
