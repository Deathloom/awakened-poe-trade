<template>
  <!-- Deathloom fork (22 Dec idea 6): need N? Split it across bulk sellers, cheapest first -->
  <div class="px-2 pb-1 text-xs">
    <div class="flex items-center gap-x-2 text-gray-400">
      <label :for="inputId" title="How many you want to buy in total: split across the cheapest sellers, whole trades only">Need</label>
      <input :id="inputId" v-model.number="need" type="number" min="1" class="w-16 bg-gray-800 rounded px-1 tabular-nums" placeholder="e.g. 40">
      <span v-if="plan && plan.lines.length" class="text-gray-300">
        {{ plan.lines.length }} seller{{ plan.lines.length === 1 ? '' : 's' }}, {{ fmt(plan.items) }} items for {{ fmt(plan.pay) }} {{ currWord }}
        <span class="text-gray-500">({{ fmtEach(plan.pay / plan.items) }} each)</span>
      </span>
    </div>
    <div v-if="plan && plan.short" class="text-yellow-300">The online sellers listed here have {{ fmt(plan.items) }}; {{ fmt(plan.short) }} short.</div>
    <div v-for="l of plan?.lines ?? []" :key="l.id" class="flex items-center gap-x-2">
      <span class="text-gray-300 truncate min-w-0">{{ l.ign }}</span>
      <span class="text-gray-500 tabular-nums shrink-0">{{ fmt(l.items) }} for {{ fmt(l.pay) }} {{ currWord }}</span>
      <button class="ui-btn ui-btn-quiet ml-auto shrink-0" :title="`Copy the whisper to ${l.ign}: paste it in game chat`" @click="copy(l)">
        <i class="far" :class="copied === l.id ? 'fa-check' : 'fa-copy'" />Whisper</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Host } from '@/web/background/IPC'
import { bulkWhisper, splitBuy, type BulkOffer, type SplitLine } from './bulk-split'
import { currencyWord } from './price-headline'

const props = defineProps<{ offers: readonly BulkOffer[], item: string, currency: string, league: string }>()
const inputId = `bulk-need-${Math.random().toString(36).slice(2, 8)}`
const need = ref<number | ''>('')
const currWord = computed(() => currencyWord(props.currency))
const plan = computed(() => typeof need.value === 'number' && need.value > 0 ? splitBuy(props.offers, need.value) : null)
const copied = ref('')
function copy (l: SplitLine) {
  Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text: bulkWhisper(l, props.item, props.currency, props.league) } })
  copied.value = l.id
  setTimeout(() => { if (copied.value === l.id) copied.value = '' }, 1500)
}
const fmt = (n: number) => String(Math.round(n * 100) / 100)
const fmtEach = (n: number) => String(Number(n.toPrecision(3)))
</script>
