// Deathloom fork (11 Dec 2026): which Path of Building opens for the game Orbhoarder is on.
// PoE1 builds (root <PathOfBuilding>) need PoE1's PoB; PoE2 builds (root <PathOfBuilding2>)
// need PoB-PoE2, or PoB says "'PathOfBuilding' root element missing". Every place in main
// that starts a PoB window goes through this (unit-tested in tests/pob-target.test.mjs).

export type PobTarget = 'pob1' | 'pob2'

export function pobFor (game: unknown): PobTarget {
  return game === 'poe2' ? 'pob2' : 'pob1'
}
