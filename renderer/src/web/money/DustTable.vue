<template>
  <!-- Deathloom fork (Codex tools 3/3): Thaumaturgic Dust per chaos (Kingsmarch disenchanting).
       Logic in dust.ts; disenchant values from the app's item data, prices from poe.ninja. -->
  <div class="flex-1 min-h-0 flex flex-col">
    <div class="flex flex-wrap items-center gap-2 px-2 py-1 shrink-0">
      <input v-model="query" class="flex-1 min-w-0 bg-gray-900 rounded px-1" placeholder="Search a unique or base" spellcheck="false" maxlength="80">
      <label class="flex items-center gap-1 text-gray-400" title="Item level (84 and up gives the most)">ilvl
        <input :value="settings.itemLevel" type="number" min="1" max="100" class="w-12 bg-gray-900 rounded px-1 text-right"
          @change="set({ itemLevel: ($event.target as HTMLInputElement).valueAsNumber })"></label>
      <label class="flex items-center gap-1 text-gray-400" title="Quality: +2 % dust per 1 %">quality
        <input :value="settings.quality" type="number" min="0" max="30" class="w-12 bg-gray-900 rounded px-1 text-right"
          @change="set({ quality: ($event.target as HTMLInputElement).valueAsNumber })"></label>
      <label class="flex items-center gap-1 text-gray-400" title="Influences and corruption implicits on the item: +50 % dust each">influences + corrupt implicits
        <input :value="settings.extras" type="number" min="0" max="6" class="w-10 bg-gray-900 rounded px-1 text-right"
          @change="set({ extras: ($event.target as HTMLInputElement).valueAsNumber })"></label>
      <select v-model="sort" class="bg-gray-900 rounded px-1" title="Sort">
        <option value="perChaos">Dust per chaos</option>
        <option value="dust">Most dust</option>
        <option value="name">Name</option>
      </select>
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2">
      <table class="w-full">
        <tr class="text-gray-500 sticky top-0 bg-gray-800">
          <th class="text-left font-normal">Unique</th>
          <th class="text-right font-normal pr-2" title="Thaumaturgic Dust from disenchanting it with the settings above">Dust</th>
          <th class="text-right font-normal pr-2" title="Cheapest poe.ninja price (any variant)">Price</th>
          <th class="text-right font-normal" title="Dust for each chaos the unique costs">Dust / c</th>
        </tr>
        <tr v-for="r of shown" :key="r.refName" class="hover:bg-gray-700">
          <td class="max-w-0 w-full truncate" :title="`${r.name} (${r.base})`">
            <item-icon :name="r.refName" ns="UNIQUE" game="poe1" size="w-5 h-5 mr-1" /><span class="text-orange-300">{{ r.name }}</span> <span class="text-gray-500">{{ r.base }}</span></td>
          <td class="text-right pr-2 font-mono" :title="wholeNumber(r.dust)">{{ compactNumber(r.dust) }}</td>
          <td class="text-right pr-2 font-mono whitespace-nowrap">
            <a v-if="r.url && r.chaos != null" href="#" class="hover:underline" @click.prevent="open(r.url)">{{ money(r.chaos) }}</a>
            <span v-else class="text-gray-500">–</span></td>
          <td class="text-right font-mono" :class="r.perChaos == null ? 'text-gray-500' : 'text-yellow-300'">{{ r.perChaos == null ? '–' : compactNumber(r.perChaos) }}</td>
        </tr>
      </table>
      <div v-if="!shown.length" class="text-gray-500 py-1">No unique matches.</div>
    </div>
    <div class="px-2 py-1 text-gray-500 shrink-0">
      <i class="fas fa-info-circle mr-1" />Dust from disenchanting uniques in Kingsmarch, same sum as the price check's dust line; {{ rows.length }} uniques.
      Prices are poe.ninja's cheapest listing per unique (any links/variant). Idea from Vlad-Linnik's loot filter fork (MIT).
    </div>
  </div>
</template>

<script setup lang="ts">
import { wholeNumber } from '@/web/format/numbers'
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { computed, ref, watch } from 'vue'
import { ITEMS_ITERATOR } from '@/assets/data'
import type { NinjaListing } from '@/web/background/Prices'
import { clampSettings, dustRows, sortDust, compactNumber, type DustSettings, type DustSort, type DustUnique } from './dust'

const props = defineProps<{ items: NinjaListing[], money: (chaos: number) => string }>()
const money = props.money

const KEY = 'deathloom.dust-table.v1'
function load (): { settings: DustSettings, sort: DustSort } {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    const sort = (['perChaos', 'dust', 'name'] as const).find(s => s === raw?.sort) ?? 'perChaos'
    return { settings: clampSettings(raw?.settings), sort }
  } catch { return { settings: clampSettings(null), sort: 'perChaos' } }
}
const saved = load()
const settings = ref<DustSettings>(saved.settings)
const sort = ref<DustSort>(saved.sort)
watch([settings, sort], () => {
  try { localStorage.setItem(KEY, JSON.stringify({ settings: settings.value, sort: sort.value })) } catch {}
})
function set (patch: Partial<DustSettings>) {
  settings.value = clampSettings({ ...settings.value, ...patch })
}

// uniques with a disenchant value, read once from the app's item data (a computed:
// review item 8, a window may load that data only when this is first shown)
const uniques = computed(() => {
  const out: DustUnique[] = []
  for (const u of ITEMS_ITERATOR('"disenchantValue"')) {
    const v = u.unique?.disenchantValue
    if (u.namespace !== 'UNIQUE' || !u.unique || v == null) continue
    out.push({ refName: u.refName, name: u.name, base: u.unique.base, disenchantValue: v })
  }
  return out
})

const query = ref('')
const rows = computed(() => dustRows(uniques.value, props.items, settings.value))
const shown = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  const list = words.length
    ? rows.value.filter(r => { const hay = `${r.name} ${r.refName} ${r.base}`.toLowerCase(); return words.every(w => hay.includes(w)) })
    : rows.value
  return sortDust(list, sort.value).slice(0, 300)
})
function open (url: string) { window.open(url) }
</script>
