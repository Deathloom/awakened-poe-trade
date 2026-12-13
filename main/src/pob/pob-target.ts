// Deathloom fork (11 Dec 2026): which Path of Building opens for the game Orbhoarder is on.
// PoE1 builds (root <PathOfBuilding>) need PoE1's PoB; PoE2 builds (root <PathOfBuilding2>)
// need PoB-PoE2, or PoB says "'PathOfBuilding' root element missing". Every place in main
// that starts a PoB window goes through this (unit-tested in tests/pob-target.test.mjs).

export type PobTarget = 'pob1' | 'pob2'

export function pobFor (game: unknown): PobTarget {
  return game === 'poe2' ? 'pob2' : 'pob1'
}

// The Open Path of Building hotkey and tray item follow the game window you're on
// (so PoE2 gets PoB-PoE2 even when the saved setting is stale); with no known game
// window, the game Orbhoarder is set to.
export function pobGame (playing: 'poe1' | 'poe2' | undefined, current: 'poe1' | 'poe2'): 'poe1' | 'poe2' {
  return playing ?? current
}
