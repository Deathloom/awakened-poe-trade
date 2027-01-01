<template>
  <!-- Deathloom fork (1 Jan 2027, idea C5): why this price, one line that opens into a panel -->
  <div class="pl-2 mb-1 text-xs">
    <button type="button" class="text-gray-400 hover:text-gray-200" :aria-expanded="open" @click="open = !open">
      <i class="fas fa-question-circle mr-1" aria-hidden="true" />{{ line }}<span class="ml-1 text-gray-500">· {{ open ? 'hide' : 'why this price?' }}</span>
    </button>
    <div v-if="open" class="mt-1 rounded bg-gray-900 p-2 space-y-1">
      <div v-if="why.kept.length">
        <div class="text-gray-400">The search asked for:</div>
        <div v-for="(k, i) of why.kept" :key="'k' + i" class="flex gap-x-2"><i class="fas fa-check text-green-500 mt-0.5" aria-hidden="true" />
          <span class="flex-1">{{ k.text }}</span><span v-if="k.range" class="text-gray-500 whitespace-nowrap">{{ k.range }}</span></div>
      </div>
      <div v-if="why.dropped.length">
        <div class="text-gray-400">Left out, so listings may have other values:</div>
        <div v-for="(d, i) of why.dropped" :key="'d' + i" class="flex gap-x-2 text-gray-500"><i class="fas fa-minus mt-0.5" aria-hidden="true" />
          <span class="flex-1">{{ d.text }}</span><span class="whitespace-nowrap" :title="d.why">{{ short(d.why) }}</span></div>
      </div>
      <div class="text-gray-500">Tick or untick mods above and search again to change what the price is based on.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { whyPrice, whyLine, type WhyStat, type WhyGroup } from './why-price'

const props = defineProps<{ stats: ReadonlyArray<WhyStat | WhyGroup> }>()
const open = ref(false)
const why = computed(() => whyPrice(props.stats))
const line = computed(() => whyLine(why.value))
function short (w?: string) { return !w ? '' : w.length > 28 ? w.slice(0, 27) + '…' : w }
</script>
