<template>
  <!-- Deathloom fork (backlog #30, 12 Dec 2026): running list of added items with a total -->
  <div class="flex flex-col gap-y-2">
    <div class="flex items-baseline gap-x-2">
      <span class="text-lg">Value bag</span>
      <span class="text-gray-500 text-sm">{{ itemCount }} {{ itemCount === 1 ? 'item' : 'items' }}</span>
      <span class="flex-1" />
      <button v-if="rows.length" class="ui-btn ui-btn-quiet text-xs" title="Copy the list and total as text (Discord, a note)" @click="copy">
        <i class="fas fa-copy mr-1" />{{ copied ? 'Copied' : 'Copy' }}</button>
      <button v-if="rows.length" class="ui-btn ui-btn-quiet text-xs" title="Empty the bag (Undo for 10 s)" @click="clear">Clear</button>
    </div>
    <div v-for="t of totals" :key="t.unit" class="text-xl leading-tight">
      {{ t.text }}
      <span v-if="t.unpriced" class="text-sm text-gray-500">+ {{ t.unpriced }} without a price</span>
    </div>
    <div v-if="lastAdded" class="text-sm text-gray-400">Added {{ lastAdded }}</div>
    <div v-if="!rows.length" class="text-sm text-gray-500 leading-snug">
      Empty. Check an item and pick Open as… → Add to value bag{{ keyText }}.
    </div>
    <div v-else class="flex flex-col max-h-80 overflow-y-auto -mx-1">
      <div v-for="r of rows" :key="r.key" class="flex items-center gap-x-1 px-1 py-0.5 rounded hover:bg-gray-700">
        <div class="w-6 h-6 flex items-center justify-center shrink-0">
          <img v-if="r.icon" :src="r.icon" class="max-w-full max-h-full">
        </div>
        <input type="number" min="0" class="w-12 bg-gray-900 rounded px-1 text-sm" :value="r.count"
          title="How many (0 removes the row)" @change="setCount(r.key, $event)">
        <div class="truncate flex-1 text-sm" :title="r.name">{{ r.name }}</div>
        <input v-if="r.each == null || editing === r.key" class="w-16 bg-gray-900 rounded px-1 text-sm"
          :placeholder="`each, ${unitText(r.unit)}`" :value="r.each ?? ''" title="Price of one (poe.ninja has none for this item)"
          @change="setPrice(r.key, $event)" @blur="editing = null">
        <button v-else class="text-sm text-right w-16 shrink-0 truncate" title="Click to type your own price of one"
          @click="editing = r.key">{{ worth(r) }}</button>
        <button class="text-gray-500 hover:text-gray-200 px-1" title="Remove" aria-label="Remove" @click="remove(r.key)"><i class="fas fa-times" /></button>
      </div>
    </div>
    <div class="text-xs text-gray-500 leading-snug">
      Prices are poe.ninja's (rares and magic gear: type your own). Kept until you close Orbhoarder; nothing is read from your stash.
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { AppConfig } from '@/web/Config'
import { copyText } from '@/web/pob/market'
import { offerUndo } from '@/web/undo/undo'
import { totalText, unitAbbr, type SmallUnit } from '../instant-card/instant-card'
import { bagTotals, bagText, parsePriceInput, type BagRow } from './value-bag'
import { bagRows, bagDivRate, removeBagRow, setBagRowCount, setBagRowPrice, setBagRows } from './bag-store'

defineProps<{
  // name of the item just added, for the line under the total
  lastAdded?: string | null
}>()

const rows = bagRows
const editing = shallowRef<string | null>(null)
const copied = shallowRef(false)

const itemCount = computed(() => rows.value.reduce((n, r) => n + r.count, 0))
const totals = computed(() => bagTotals(rows.value).map(t => ({
  unit: t.unit,
  unpriced: t.unpriced,
  text: totalText(1, t.small, t.unit, bagDivRate.value)
})))
const keyText = computed(() => {
  const k = AppConfig().pob?.valueBagKey
  return k ? ` (or press ${k} over it)` : ''
})

function unitText (u: SmallUnit) { return unitAbbr(u) }
function worth (r: BagRow) { return r.each == null ? '' : totalText(r.count, r.each, r.unit, bagDivRate.value) }

function setCount (key: string, e: Event) {
  const n = Number((e.target as HTMLInputElement).value)
  if (Number.isFinite(n)) setBagRowCount(key, n)
}
function setPrice (key: string, e: Event) {
  setBagRowPrice(key, parsePriceInput((e.target as HTMLInputElement).value))
  editing.value = null
}
function remove (key: string) { removeBagRow(key) }
function clear () {
  const was = rows.value
  setBagRows([])
  offerUndo(`Value bag emptied (${was.length})`, () => { setBagRows(was) })
}
function copy () {
  copyText(bagText(rows.value, bagDivRate.value))
  copied.value = true
  setTimeout(() => { copied.value = false }, 1500)
}
</script>
