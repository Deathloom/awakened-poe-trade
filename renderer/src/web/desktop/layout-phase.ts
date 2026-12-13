// Deathloom fork (16 Nov 2026): All tab has a Levelling and a Mapping layout.
// Auto mode follows the game: the first atlas map switches to Mapping; a new
// character (act 1's first zone) switches back. 11 Dec 2026: per game; PoE2's
// first zone is "G1_1" (The Riverbank), maps "MapBluff" etc.
// Pure logic (unit tested in tests/logic.test.mjs).

export type LayoutMode = 'levelling' | 'mapping'
// Deathloom fork (UI review 13 Dec 2026): the Trader layout can be picked too (its
// own saved layout); Auto only ever follows the game between Levelling and Mapping
export type LayoutSlot = LayoutMode | 'trader'
export type LayoutPref = 'auto' | LayoutSlot

// area codes from Client.txt ("Generating level 68 area "MapWorldsStrand"")
export function phaseForArea (code: string | undefined | null): LayoutMode | null {
  if (!code) return null
  if (/^Map/i.test(code) && !/Hideout/i.test(code)) return 'mapping'
  // act 1's first zone: PoE1 The Twilight Strand, PoE2 The Riverbank
  if (code === '1_1_1' || code === 'G1_1') return 'levelling'
  return null
}

export function effectiveMode (pref: LayoutPref, phase: LayoutMode): LayoutSlot {
  return pref === 'auto' ? phase : pref
}

// Mapping layouts saved before the tree map was in the Mapping default
// (1.0.91-beta.1/2; Gerhard: you still level in maps): add it once, above Build
// (or at the end of the last column). Removing it afterwards sticks (caller
// remembers it ran). Heights are re-normalised by the caller.
interface LayoutLike { cols: Array<{ items: Array<{ id: string, h: number }> }> }
export function addTreeMapOnce<T extends LayoutLike> (l: T): T {
  if (!l.cols.length || l.cols.some(c => c.items.some(it => it.id === 'tree'))) return l
  const col = l.cols.find(c => c.items.some(it => it.id === 'gear')) ?? l.cols[l.cols.length - 1]
  const gear = col.items.findIndex(it => it.id === 'gear')
  col.items.splice(gear >= 0 ? gear : col.items.length, 0, { id: 'tree', h: 1 / col.items.length })
  return l
}

// Mapping layouts saved from the 1 Dec ready-made Mapping layout lost Build (gear,
// gems, tree): add it once at the top of the first column. Removing it afterwards
// sticks (caller remembers it ran). Heights are re-normalised by the caller.
export function addGearOnce<T extends LayoutLike> (l: T): T {
  if (!l.cols.length || l.cols.some(c => c.items.some(it => it.id === 'gear'))) return l
  const col = l.cols[0]
  col.items.unshift({ id: 'gear', h: 1 / col.items.length })
  return l
}

// Mapping layouts still exactly as an old ready-made Mapping layout left them
// (1 Dec / 4 Dec / 10 Dec, PoE1 or PoE2; panel order only, sizes may differ) were
// never arranged by the player: they move once to the current default (Gerhard: left
// Build + Tree map, middle This session + 2, right Atlas tree + Cheat sheets).
// Any other saved layout is the player's own and is kept.
const OLD_MAPPING_DEFAULTS: string[][][] = [
  [['gear', 'atlas', 'tree'], ['session', 'farm', 'mods'], ['boss', 'alerts', 'cheats', 'trades']],
  [['gear', 'tree', 'session'], ['farm', 'boss', 'split'], ['alerts', 'cheats', 'trades']],
  // 10 Dec (1.0.109-beta.3/4), before the 11 Dec sizes and Price alerts strip
  [['gear', 'tree'], ['session', 'mods', 'farm'], ['atlas', 'cheats']],
  [['gear', 'tree'], ['session', 'farm', 'boss'], ['cheats']],
  // 11 Dec PoE2 (1.0.109-beta.5 to beta.9), before PoE2 got its own layout
  [['gear', 'tree'], ['session', 'farm', 'boss'], ['cheats', 'alerts']],
  // 11 Dec PoE2 (#517, beta.10 to beta.15), before it matched PoE1's
  [['gear', 'tree'], ['session', 'farm', 'boss'], ['cheats', 'progress', 'alerts']]
]
export function isOldMappingDefault (l: LayoutLike): boolean {
  const ids = l.cols.map(c => c.items.map(it => it.id))
  return OLD_MAPPING_DEFAULTS.some(d => JSON.stringify(d) === JSON.stringify(ids))
}
