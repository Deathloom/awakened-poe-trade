// Deathloom fork (PoE2 parity P3): what the PoE2 loot filter add-on shows, from the
// PoE2 Shopping list (a buy list you fill in). Only names PoE2's item data knows go
// in (a filter with an unknown BaseType == name may not load). Also keeps the add-on
// up to date while the Shopping list is open (Settings → Loot filter → Keep it updated),
// like PoE1's MarketShopping.vue.
import { computed, onUnmounted, shallowRef, watch } from 'vue'
import { keepKnown, wantsCount, wantsFromBuyList, wantsSignature } from '@ipc/loot-filter'
import { loadPoe2Data } from '@/web/price-check/poe2-data'
import { ITEM_BY_REF } from '@/poe2/assets/data'
import { lfSettings, setLfLastWants, updateAddon } from './loot-filter-store'
import { IS_OTHER_DEVICE } from './price-alerts-store'
import type { SellEntry } from './market-tools'

const ready = shallowRef(false)
let loading = false
function ensureData () {
  if (ready.value || loading) return
  loading = true
  loadPoe2Data().then(() => { ready.value = true }, console.error).finally(() => { loading = false })
}

export function usePoe2LootWants (list: () => SellEntry[]) {
  ensureData()
  const checked = computed(() => {
    // before the item data is in, nothing is known: keep the add-on as it is
    if (!ready.value) return { wants: { bases: [], uniqueBases: [], gems: [] }, unknown: [] as string[] }
    const w = wantsFromBuyList(list(), (name) => {
      // a unique's normal base (not the Runemastered one) when poe.ninja gave none
      const all = ITEM_BY_REF('UNIQUE', name) ?? []
      const u = all.find(x => !x.unique?.base.startsWith('Runemastered ')) ?? all[0]
      return u?.unique?.base ?? null
    })
    return keepKnown(w, {
      base: (n) => (ITEM_BY_REF('ITEM', n)?.length ?? 0) > 0 || (ITEM_BY_REF('GEM', n)?.length ?? 0) > 0,
      gem: () => null
    })
  })
  const total = computed(() => wantsCount(checked.value.wants))
  const wantsLine = computed(() => {
    const w = checked.value.wants
    if (!ready.value) return 'Reading the PoE2 item list…'
    if (!total.value) return 'Nothing on the Shopping list that a filter can show, so nothing to add.'
    const parts = [[w.uniqueBases.length, 'unique base'], [w.bases.length, 'item']]
      .filter(([n]) => n).map(([n, s]) => `${n} ${s}${n === 1 ? '' : 's'}`)
    const unknown = checked.value.unknown.length
    return `Adds: ${parts.join(', ')}.${unknown ? ` ${unknown} left out: not a known item name.` : ''}`
  })
  return { checked, total, wantsLine, ready }
}

// "Keep it updated": write the add-on again ~3 s after the list changes. Only once
// the item data is in, so a slow load never empties the add-on.
export function useKeepPoe2AddonUpdated (list: () => SellEntry[]) {
  const { checked, ready } = usePoe2LootWants(list)
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastSig = ''
  watch([() => wantsSignature(checked.value.wants), ready, () => lfSettings.value.auto, () => lfSettings.value.source], ([sig, ok]) => {
    clearTimeout(timer)
    if (!ok || IS_OTHER_DEVICE) return
    timer = setTimeout(() => {
      setLfLastWants('PoE2 Shopping list', checked.value.wants)
      const s = lfSettings.value
      const key = `${s.source}|${sig}`
      if (!s.auto || !s.source || key === lastSig) return
      lastSig = key
      updateAddon(s.source, checked.value.wants, true)
    }, 3000)
  }, { immediate: true })
  onUnmounted(() => { clearTimeout(timer) })
}
