// Deathloom fork (new-player mode, 22 Dec 2026): Learn → Tours. Short "do it" tours that
// open the real place, point at the real control and, for some steps, wait until you've
// done it (the step ticks by itself from what Orbhoarder sees). Pure: the steps and the
// wait checks (tests/learn-data.test.mjs). The window tour is the existing first-run tour.
import type { Game } from '@ipc/game'

export const TOURS_DONE_KEY = 'orbhoarder-local.tours-done.v1'

// what a waiting step watches; it is done when the number goes up after the step opened
export type TourWait = 'priceChecks' | 'buildLoaded' | 'trades' | 'charLevel'
export interface TourFacts { priceChecks: number, buildLoaded: number, trades: number, charLevel: number, at?: number }

export interface TourStep {
  title: string
  body: string
  // 'view/sub' to open for the step
  go?: string
  // data-tour key of the control to point at (sub-tab buttons are '<view>-<sub>')
  target?: string
  wait?: TourWait
}
export interface TourDef { id: string, title: string, what: string, icon: string, steps: TourStep[] }

export interface TourKeys { priceKey: string, overlayKey: string }

export function tourList (game: Game, k: TourKeys): TourDef[] {
  const poe2 = game === 'poe2'
  const money = poe2 ? 'Exalted or Divine Orbs' : 'Chaos or Divine Orbs'
  return [
    { id: 'window', title: 'The Orbhoarder window', icon: 'fa-window-maximize', what: 'A one-minute look at every tab (the tour from the first start).', steps: [] },
    {
      id: 'price',
      title: 'Your first price check',
      icon: 'fa-tag',
      what: 'Check what an item is worth while you play.',
      steps: [
        { title: 'The Check key', body: `In game, hover an item and press ${k.priceKey}. Orbhoarder reads the item and shows its price next to it. You can change the key in Settings → Hotkeys.` },
        { title: 'Try it now', body: `Go to the game, hover any item (in your bag or on the ground) and press ${k.priceKey}. This step ticks by itself when Orbhoarder sees the check.`, wait: 'priceChecks' },
        { title: 'Reading the price card', body: 'The top line is what similar items are listed for. Trade opens the same search on GGG\'s trade site. Press the key twice on a map or waystone to check its modifiers instead.' }
      ]
    },
    {
      id: 'build',
      title: 'Set up your build',
      icon: 'fa-hammer',
      what: 'Load a build so Orbhoarder can compare items, gems and the tree to it.',
      steps: [
        { title: 'Get a build', go: 'build/get', target: 'build-get', body: 'Pick a starter or paste a build code or link from a guide here. Orbhoarder loads it into Path of Building for you.' },
        { title: 'Load one now', go: 'build/get', body: 'Import a build. This step ticks by itself once a build is loaded.', wait: 'buildLoaded' },
        { title: 'Your gear, gems and tree', go: 'build/build', target: 'build-build', body: 'Here is what the build wants in each slot, its gems and its passive tree. Price checks now compare items to this build.' },
        { title: 'What to do next', go: 'build/progress', target: 'build-progress', body: 'Build progress ticks off gear, gems and tree steps as you go and finds upgrades.' }
      ]
    },
    {
      id: 'levelling',
      title: 'The Levelling guide',
      icon: 'fa-route',
      what: 'Follow the campaign zone by zone.',
      steps: [
        { title: 'The guide', go: 'levelling/guide', target: 'levelling-guide', body: poe2 ? 'The guide moves on by itself as you enter zones and shows what to do in each one.' : 'The guide moves on by itself as you enter zones and shows quests, quest gems, gem swaps and your next passives.' },
        { title: 'Over the game too', body: `Press ${k.overlayKey} in game to open the overlay; the Levelling guide panel shows there as well. Settings → Panels and layouts decides what shows while you play.` },
        { title: 'Level up once', go: 'levelling/guide', body: 'Play until your character gains a level. This step ticks by itself from the game log.', wait: 'charLevel' },
        { title: 'Ascendancy', go: 'levelling/trials', target: 'levelling-trials', body: poe2 ? 'Trials shows the ascendancy trials and what each needs.' : 'Trials shows today\'s Labyrinth layouts and a run checklist.' }
      ]
    },
    {
      id: 'trading',
      title: 'Trading',
      icon: 'fa-handshake',
      what: 'Buy an item safely and keep track of it.',
      steps: [
        { title: 'Search', go: 'trade/search', target: 'trade-search', body: 'Market search finds who sells an item, cheapest first. A price check\'s Trade button opens GGG\'s trade site in your browser; press the whisper button there to copy a message to the seller.' },
        { title: 'Whispers and ledger', go: 'trade/whispers', target: 'trade-whispers', body: `Your trade whispers land here, and each trade you make is kept with its price in ${money}.` },
        { title: 'Trade once', go: 'trade/whispers', body: 'Make a trade in game. This step ticks by itself when the trade shows in your ledger.', wait: 'trades' },
        { title: 'Stay safe', body: 'Only trade in the game\'s trade window. Check the item and the price in the window before you accept; nobody real asks for your account or a payment outside the game.' }
      ]
    }
  ]
}

export const tourStart = (f: TourFacts): TourFacts => ({ ...f })

// a waiting step is done once its number went up after the step opened
export function waitDone (wait: TourWait | undefined, start: TourFacts, now: TourFacts): boolean {
  return wait == null || now[wait] > start[wait]
}

export function parseDone (raw: string | null): Set<string> {
  try {
    const v: unknown = JSON.parse(raw ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 20) : [])
  } catch { return new Set() }
}
