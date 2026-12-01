// Deathloom fork (W3, mod tier detail): the tier list of each source of a stat
// filter, loaded once per row. The row shows it on hover by itself (no need to
// turn on the "Mods" toggle) and inside the mod info box when that is on.
import { shallowRef, watchEffect, type Ref } from 'vue'
import { loadModTiers, tierLadder, type TierModInfo, type TierRow } from './mod-tiers'

interface Source { modifier: { info: TierModInfo } }
interface Item { info: { refName: string }, itemLevel?: number }

export function useTierLadders (
  game: 'poe1' | 'poe2',
  item: () => Item | undefined,
  sources: () => Source[]
): Ref<Array<TierRow[] | null>> {
  const ladders = shallowRef<Array<TierRow[] | null>>([])
  watchEffect(async (onCleanup) => {
    let stale = false
    onCleanup(() => { stale = true })
    const it = item()
    const list = sources()
    ladders.value = []
    // Hybrid stats built from many mods (pseudo totals) don't get a list.
    if (!it || !list.length || list.length > 2) return
    if (!list.some(s => s.modifier.info.name &&
      (s.modifier.info.generation === 'prefix' || s.modifier.info.generation === 'suffix'))) return
    const data = await loadModTiers(game)
    if (!data || stale) return
    ladders.value = list.map(s => tierLadder(data, it.info.refName, s.modifier.info, it.itemLevel))
  })
  return ladders
}
