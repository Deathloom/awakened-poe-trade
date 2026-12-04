<template>
  <!-- Deathloom fork (Codex tools 2/3): divination cards: stack, reward, set cost vs reward
       value at poe.ninja prices. Logic in div-cards.ts, data in public/data/div-cards.json. -->
  <div class="flex-1 min-h-0 flex flex-col">
    <div class="flex flex-wrap items-center gap-1 px-2 py-1 shrink-0">
      <input v-model="query" class="flex-1 min-w-0 bg-gray-900 rounded px-1" placeholder="Search a card or reward (e.g. mirror, headhunter)" spellcheck="false" maxlength="80">
      <select v-model="sort" class="bg-gray-900 rounded px-1" title="Sort">
        <option value="profit">Best flip</option>
        <option value="set">Full set cost</option>
        <option value="card">Card price</option>
        <option value="name">Name</option>
      </select>
      <label class="flex items-center gap-1 text-gray-400" title="Only cards with a priced reward">
        <input v-model="pricedOnly" type="checkbox">priced rewards</label>
    </div>
    <div v-if="loadError" class="px-2 text-red-400">Couldn't load the card list ({{ loadError }}).</div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2">
      <table class="w-full">
        <tr class="text-gray-500 sticky top-0 bg-gray-800">
          <th class="text-left font-normal">Card</th>
          <th class="text-right font-normal pr-2" title="Cards in a full set">Set</th>
          <th class="text-right font-normal pr-2" title="poe.ninja price of one card: what Currency Exchange trades went through at. The asking price in the in-game exchange can be higher, check it before buying a set.">Card</th>
          <th class="text-right font-normal pr-2" title="Card price × set size">Set cost</th>
          <th class="text-right font-normal pr-2" title="poe.ninja price of the reward (≈: the reward has conditions, e.g. corrupted or item level, that price doesn't know)">Reward</th>
          <th class="text-right font-normal" title="Reward − set cost">Flip</th>
        </tr>
        <tr v-for="r of shown" :key="r.name" class="hover:bg-gray-700 align-top">
          <td class="max-w-0 w-full">
            <div class="flex items-center gap-1 min-w-0"><item-icon :name="r.name" ns="DIVINATION_CARD" game="poe1" /><div class="truncate">
              <a v-if="r.url" href="#" class="hover:underline" :title="`${r.name} on poe.ninja`" @click.prevent="open(r.url)">{{ r.name }}</a>
              <span v-else>{{ r.name }}</span>
            </div></div>
            <div class="truncate text-gray-500 pl-6" :title="r.reward">{{ r.reward }}</div>
          </td>
          <td class="text-right pr-2 font-mono text-gray-400">{{ r.stack }}</td>
          <td class="text-right pr-2 font-mono">{{ r.card == null ? '–' : money(r.card) }}</td>
          <td class="text-right pr-2 font-mono">{{ r.set == null ? '–' : money(r.set) }}</td>
          <td class="text-right pr-2 font-mono whitespace-nowrap">
            <a v-if="r.value?.url" href="#" class="hover:underline" @click.prevent="open(r.value.url)">{{ rewardText(r) }}</a>
            <span v-else>{{ rewardText(r) }}</span></td>
          <td class="text-right font-mono whitespace-nowrap" :class="r.profit == null ? 'text-gray-500' : r.profit > 0 ? 'text-green-400' : 'text-gray-400'">
            {{ r.profit == null ? '–' : `${r.value && !r.value.exact ? '≈ ' : ''}${r.profit > 0 ? '+' : ''}${money(r.profit)}` }}</td>
        </tr>
      </table>
      <div v-if="file && !shown.length" class="text-gray-500 py-1">No card matches.</div>
    </div>
    <div class="px-2 py-1 text-gray-500 shrink-0">
      <i class="fas fa-info-circle mr-1" />{{ file?.cards.length ?? 0 }} cards (list from {{ file?.updated || '…' }}). Prices from poe.ninja (what Currency Exchange trades went through at; the in-game asking price can be higher, so check it before buying a set). A flip with ≈ needs a check (corrupted, links, item level…), random rewards aren't priced.
      Turning in a set is done in game by you. Idea from Vlad-Linnik's loot filter fork (MIT).
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { NinjaListing } from '@/web/background/Prices'
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { readCardFile, cardRows, sortRows, filterRows, type CardFile, type CardRow, type CardSort } from './div-cards'

const props = defineProps<{ items: NinjaListing[], money: (chaos: number) => string }>()
const money = props.money

const file = shallowRef<CardFile | null>(null)
const loadError = ref('')
fetch(`${import.meta.env.BASE_URL}data/div-cards.json`)
  .then(async r => { if (!r.ok) throw new Error(String(r.status)); return await r.json() })
  .then(j => { file.value = readCardFile(j) })
  .catch(e => { loadError.value = String((e as Error)?.message ?? e) })

const SORT_KEY = 'deathloom.div-cards-sort.v1'
const sort = ref<CardSort>((() => {
  try { const v = localStorage.getItem(SORT_KEY); return (['profit', 'card', 'set', 'name'] as const).find(s => s === v) ?? 'profit' } catch { return 'profit' }
})())
watch(sort, (v) => { try { localStorage.setItem(SORT_KEY, v) } catch {} })
const query = ref('')
const pricedOnly = ref(false)

const rows = computed(() => file.value ? cardRows(file.value, props.items) : [])
const shown = computed(() => {
  const list = filterRows(rows.value, query.value)
  return sortRows(pricedOnly.value ? list.filter(r => r.value) : list, sort.value).slice(0, 300)
})

function rewardText (r: CardRow): string {
  if (!r.value) return '–'
  return `${r.value.exact ? '' : '≈ '}${money(r.value.chaos)}`
}
function open (url: string) { window.open(url) }
</script>
