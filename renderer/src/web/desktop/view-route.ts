// Deathloom fork (layout review 27 Nov 2026): sub-tabs of the Orbhoarder
// window's top tabs (Reference → Recipes, Trade → Trade site, …), and the old
// tab names hotkeys, buttons and saved views still use. Each window keeps its
// own sub-tab per tab, like its top tab.
import { computed, reactive, type WritableComputedRef } from 'vue'
import { readWindowKey, windowKey } from '@/web/hud/is-hud'
import { shownSubTab } from './tabs'
import { isPoe2 } from './panels'

const subs = reactive<Record<string, string>>({})
const subKey = (view: string) => `deathloom.desktop-sub.${view}.v1`

// UI review 13 Dec 2026: Craft, Profit and Market kept their own sub-tab keys, so Ctrl+K,
// Help links and the "?" couldn't open their sub-tabs. They use the shared one now; a
// window that never saved one there starts on the sub-tab it had under the old key (once).
const OLD_SUB_KEYS: Record<string, string> = {
  craft: 'deathloom.craft-tab.v1',
  profit: 'deathloom.money-tab.v1',
  market: 'deathloom.market.tab.v1'
}
function migrateOldSub (view: string) {
  const old = OLD_SUB_KEYS[view]
  if (!old) return
  try {
    if (readWindowKey(subKey(view)) != null) return
    const v = localStorage.getItem(old)
    // Market → All prices is beside the Market in the window, not one of its sub-tabs
    if (v && /^[a-z]+$/.test(v) && !(view === 'market' && v === 'all')) localStorage.setItem(windowKey(subKey(view)), v)
  } catch {}
}
for (const v of Object.keys(OLD_SUB_KEYS)) migrateOldSub(v)

export function setSub (view: string, sub: string) {
  subs[view] = sub
  try { localStorage.setItem(windowKey(subKey(view)), sub) } catch {}
}

// the sub-tab a top tab shows now (undefined: never opened, so its first one)
export function currentSub (view: string): string | undefined {
  if (!(view in subs)) {
    try { const saved = readWindowKey(subKey(view)); if (saved != null) return saved } catch {}
    return undefined
  }
  return subs[view]
}

// the sub-tab a top tab really shows: the saved one when this game has it, else the
// first one shown (a PoE1-only sub-tab while PoE2 is played shows the first one)
export function shownSub (view: string): string | undefined {
  return shownSubTab(view, currentSub(view), isPoe2() ? 'poe2' : 'poe1')
}

export function hasSavedSub (view: string): boolean {
  try { return readWindowKey(subKey(view)) != null } catch { return false }
}

export function useSubTab<T extends string> (view: string, ids: readonly T[], def: T): WritableComputedRef<T> {
  if (!(view in subs)) {
    let saved: string | null = null
    try { saved = readWindowKey(subKey(view)) } catch {}
    subs[view] = saved ?? def
  }
  return computed<T>({
    get: () => ids.includes(subs[view] as T) ? subs[view] as T : def,
    set: (v) => { setSub(view, v) }
  })
}

// old top tab → [new top tab, sub-tab]; also what main and the overlay still send
export const LEGACY_VIEWS: Record<string, [string, string?]> = {
  guide: ['levelling', 'guide'],
  next: ['levelling', 'guide'],
  help: ['learn', 'help'],
  // layout review 22 Dec 2026: Reference became Learn
  reference: ['learn', 'help'],
  cheats: ['league', 'mechanics'],
  // layout review 22 Dec 2026 (step 4): Profit and poe.ninja are no longer tabs
  money: ['mapping', 'advisor'],
  profit: ['mapping', 'advisor'],
  web: ['market', 'watched'],
  trades: ['trade', 'whispers'],
  search: ['trade', 'search'],
  site: ['trade', 'search'],
  // 22 Dec 2026: the Friends tab went; its places open Build → Build sync
  friends: ['build', 'sync'],
  board: ['build', 'sync'],
  sharing: ['build', 'sync'],
  atlas: ['mapping', 'atlas'],
  session: ['mapping', 'session'],
  farm: ['mapping', 'farm'],
  mods: ['mapping', 'mods'],
  lab: ['levelling', 'trials'],
  progress: ['build', 'progress'],
  // UI review 13 Dec 2026: older buttons asked for 'shop' (Market → Shopping)
  shop: ['market', 'shop'],
  // app review wave R (1 Dec 2026): tools that moved out of Profit
  split: ['mapping', 'session'],
  crafting: ['craft'],
  // layout review 22 Dec 2026: 'league' is a tab of its own now
  planners: ['league', 'this']
}

export function resolveView (v: string, known: (v: string) => boolean): { view: string, sub?: string } | null {
  const legacy = LEGACY_VIEWS[v]
  if (legacy && known(legacy[0])) return { view: legacy[0], sub: legacy[1] }
  return known(v) ? { view: v } : null
}
