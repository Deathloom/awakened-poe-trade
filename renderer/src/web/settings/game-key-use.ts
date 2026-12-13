// Deathloom fork (UI review 13 Dec 2026): which default game key an Orbhoarder hotkey
// would take, for the game being played. PoE1's list is in ipc/game-keys.ts; PoE2's
// defaults differ (Space is dodge roll, 1 and 2 are the life and mana flasks, there is
// no atlas key). Players can rebind keys in game, so this is only a hint. Pure.
import { poe1KeyUse } from '@ipc/game-keys'

const POE2_DEFAULT_KEYS: Record<string, string> = {
  'Q': 'a skill',
  'W': 'a skill',
  'E': 'a skill',
  'R': 'a skill',
  'T': 'a skill',
  'Ctrl + Q': 'a skill (second skill set)',
  'Ctrl + W': 'a skill (second skill set)',
  'Ctrl + E': 'a skill (second skill set)',
  'Ctrl + R': 'a skill (second skill set)',
  'Ctrl + T': 'a skill (second skill set)',
  '1': 'life flask',
  '2': 'mana flask',
  'X': 'weapon set swap',
  'Space': 'dodge roll',
  'I': 'inventory',
  'C': 'character panel',
  'P': 'passive tree',
  'Ctrl + C': 'copy item text (price check needs it)',
  'Ctrl + Alt + C': 'copy item text with mod details',
  'Ctrl + F': 'stash or vendor search',
  'Ctrl + V': 'paste (chat, search)',
  'Enter': 'chat',
  'Tab': 'map overlay'
}

export function poe2KeyUse (hotkey: string | null | undefined): string | undefined {
  if (!hotkey) return undefined
  return POE2_DEFAULT_KEYS[hotkey]
}

// what the key does by default in the game being played, or undefined when it is free
export function gameKeyUse (game: string | null | undefined, hotkey: string | null | undefined): string | undefined {
  return game === 'poe2' ? poe2KeyUse(hotkey) : poe1KeyUse(hotkey)
}
