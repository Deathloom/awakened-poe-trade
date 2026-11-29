// Deathloom fork (PoE2 parity P2): the small currency the Market tools count in.
// PoE1: Chaos Orb ("c"). PoE2: Exalted Orb ("ex"); divines are the big unit in both.
// Pure (no Config import): use-market.ts picks the one for the active game.
import type { Game } from '@ipc/game'

export interface CoreUnit {
  // after a number: "12 c", "12 ex"
  short: string
  // in words: "12 chaos", "12 exalted"
  word: string
  // the item itself (worth 1)
  item: string
}

export const CHAOS_UNIT: CoreUnit = { short: 'c', word: 'chaos', item: 'Chaos Orb' }
export const EXALTED_UNIT: CoreUnit = { short: 'ex', word: 'exalted', item: 'Exalted Orb' }

export function coreUnitFor (game: Game | undefined): CoreUnit {
  return game === 'poe2' ? EXALTED_UNIT : CHAOS_UNIT
}
