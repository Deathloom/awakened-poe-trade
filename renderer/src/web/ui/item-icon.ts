// Deathloom fork (item icons, 4 Dec 2026): GGG item / currency icon for a name, for
// tables and lists that only know an item's name (Market, Div cards, Content value,
// Shopping, Wanted, Loot split, Disenchant, Upgrade finder, Companion, Advisor).
// ART RULE: icons are only ever loaded at runtime from web.poecdn.com, using the URLs
// the item data already holds (from GGG's trade API / poe.ninja), exactly like the
// price check. Nothing is bundled. Any other host is refused (see safeIconUrl).
import { shallowRef } from 'vue'
import { AppConfig } from '@/web/Config'
import { ITEM_BY_REF, ITEM_BY_TRANSLATED, ensurePoe1Data, poe1DataReady } from '@/assets/data'
import * as POE2 from '@/poe2/assets/data'
import { loadPoe2Data, poe2DataReady } from '@/web/price-check/poe2-data'
import type { Game } from '@ipc/game'
import { findIcon, whisperNames, type Finder, type IconNs } from './item-icon-logic'

export * from './item-icon-logic'

// bumps when the PoE2 (or PoE1, review item 8) data arrives so computed icons re-evaluate
const poe2Tick = shallowRef(0)
const cache = new Map<string, string | null>()

function currentGame (): Game {
  try { return AppConfig().game === 'poe2' ? 'poe2' : 'poe1' } catch { return 'poe1' }
}

export function itemIcon (name: string | undefined | null, opts: { ns?: IconNs, game?: Game, whisper?: boolean } = {}): string | undefined {
  if (!name) return undefined
  const game = opts.game ?? currentGame()
  if (game === 'poe2') {
    if (poe2Tick.value < 0) return undefined // reactive dependency
    if (!poe2DataReady()) {
      loadPoe2Data().then(() => { cache.clear(); poe2Tick.value++ }, () => {})
      return undefined
    }
  } else if (!poe1DataReady()) {
    // review item 8: this window hasn't loaded the PoE1 item data (yet); nothing
    // is cached until it's in, and the lookups re-run then (as for PoE2)
    if (poe2Tick.value < 0) return undefined // reactive dependency
    ensurePoe1Data().then(() => { cache.clear(); poe2Tick.value++ }, () => {})
    return undefined
  }
  const key = `${game}|${opts.ns ?? ''}|${opts.whisper ? 'w' : ''}|${name}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit ?? undefined
  const finders: Finder[] = game === 'poe2'
    ? [POE2.ITEM_BY_REF as Finder, POE2.ITEM_BY_TRANSLATED as Finder]
    : [ITEM_BY_REF as Finder, ITEM_BY_TRANSLATED as Finder]
  let url: string | undefined
  for (const n of opts.whisper ? whisperNames(name) : [name]) {
    url = findIcon(n, finders, opts.ns)
    if (url) break
  }
  if (cache.size > 4000) cache.clear()
  cache.set(key, url ?? null)
  return url
}
