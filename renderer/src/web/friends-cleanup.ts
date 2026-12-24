// Deathloom fork (22 Dec 2026): the friends features (trade board, League race, League
// goals, Activity and the group-shared extras) were removed on Gerhard's word; Discord
// sign-in and build sync stay. This clears what those features kept on this PC, once.
// The cut list (22 Dec 2026, Gerhard) adds the tools that went with it: Loot split, Crafting
// costs and the Trade site tab's saved searches.
// Pure apart from localStorage (tested in tests/friends-cleanup.test.mjs).

export const FRIENDS_CLEANUP_KEY = 'orbhoarder-local.friends-removed.v1'

// what the removed features stored (PoE1 keys; PoE2 adds ".poe2")
export const REMOVED_KEYS = [
  'deathloom.board-character.v1',
  'deathloom.board-ping.v1',
  'deathloom.board-seen-matches.v1',
  'deathloom.board-used.v1',
  'deathloom.goal-board.v1',
  'deathloom.goal-board.name',
  'deathloom.group-share.v1',
  'deathloom.group-status.v1',
  'orbhoarder-local.kept-for.v1',
  // the best drops wall (only Friends → Group showed it)
  'orbhoarder-local.best-drops.v1',
  // cut list: Loot split's party, Crafting costs' rows, the Trade site tab's saved searches
  'deathloom.loot-split.v1',
  'deathloom.craft-cost.v1',
  'deathloom.trade-saved.v1'
] as const

export interface KeyStore {
  getItem: (k: string) => string | null
  setItem: (k: string, v: string) => void
  removeItem: (k: string) => void
}

// the keys to clear, both games
export function removedKeys (): string[] {
  return REMOVED_KEYS.flatMap(k => [k, `${k}.poe2`])
}

// clears once; returns how many keys held something
export function dropFriendsData (store: KeyStore): number {
  if (store.getItem(FRIENDS_CLEANUP_KEY)) return 0
  let n = 0
  for (const k of removedKeys()) {
    if (store.getItem(k) !== null) n++
    store.removeItem(k)
  }
  store.setItem(FRIENDS_CLEANUP_KEY, new Date().toISOString())
  return n
}

export function startFriendsCleanup () {
  try { dropFriendsData(localStorage) } catch {}
}
