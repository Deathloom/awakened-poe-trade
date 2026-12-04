<template>
  <!-- Deathloom fork (W1): instant poe.ninja card beside the checked item -->
  <div class="bg-gray-800 text-gray-200 rounded border border-gray-600 shadow-lg p-2 flex flex-col gap-y-1"
    @keydown.space.prevent="$emit('live')" @keydown.enter.prevent="$emit('live')" tabindex="-1">
    <div class="flex items-center gap-x-2">
      <div class="w-8 h-8 flex items-center justify-center shrink-0">
        <img :src="data.icon" class="max-w-full max-h-full overflow-hidden">
      </div>
      <div class="truncate flex-1" :title="data.name">{{ data.name }}</div>
    </div>
    <div class="flex items-baseline gap-x-2">
      <div class="text-lg leading-tight flex items-center gap-x-1">
        <span>{{ each.main }}</span>
        <img :src="eachIcon" class="w-5 h-5">
      </div>
      <div v-if="each.sub" class="text-xs text-gray-500">{{ each.sub }}</div>
    </div>
    <div v-if="data.stack != null && data.stack > 1" class="text-sm text-gray-400">
      Your {{ data.stack }} <i class="fas fa-arrow-right text-gray-600 px-1 text-xs" /> {{ total(data.stack) }}
    </div>
    <div v-if="data.stackMax != null && data.stackMax > 1 && data.stackMax !== data.stack" class="text-sm text-gray-400">
      Full stack ({{ data.stackMax }}) <i class="fas fa-arrow-right text-gray-600 px-1 text-xs" /> {{ total(data.stackMax) }}
    </div>
    <button v-if="change" class="flex items-center gap-x-2 text-sm rounded hover:bg-gray-700 -mx-1 px-1"
      title="Open on poe.ninja" @click="$emit('ninja')">
      <span :class="change.percent >= 0.5 ? 'text-green-500' : (change.percent <= -0.5 ? 'text-red-500' : 'text-gray-400')">
        {{ change.percent >= 0 ? '+' : '' }}{{ Math.round(change.percent) }}&thinsp;%</span>
      <span class="text-xs text-gray-500">7 days</span>
      <svg width="56" height="16" class="shrink-0">
        <path :d="spark" fill="none" stroke="#a0aec0" stroke-width="1.2" />
      </svg>
    </button>
    <div v-if="fake.suspicious" class="text-sm text-yellow-500 leading-snug">
      <i class="fas fa-exclamation-triangle" /> poe.ninja price looks fake: {{ fake.reason }}. Check live offers.
    </div>
    <div class="flex gap-x-1 mt-1">
      <button class="btn flex-1" @click="$emit('live')">Live offers</button>
      <button class="btn" @click="$emit('details')">Details</button>
    </div>
    <!-- Deathloom fork (hotkey consolidation): Open as… switch -->
    <slot />
    <div class="text-xs text-gray-500 leading-snug">{{ hotkey }} again for live offers. Hold {{ hold }} to move onto the card.</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { priceText, totalText, weekChange, fakeCheck, sparkPath, type InstantCardData } from './instant-card'
import { currencyIcon } from '@/web/ui/icons'

const props = defineProps<{
  data: InstantCardData
  hotkey: string
  hold: string
}>()
defineEmits<{ live: [], details: [], ninja: [] }>()

const ICONS = { chaos: currencyIcon('chaos'), exalted: currencyIcon('exalted'), div: currencyIcon('divine') }

const each = computed(() => priceText(props.data.each, props.data.unit, props.data.divRate))
const eachIcon = computed(() => each.value.main.endsWith('div') ? ICONS.div : ICONS[props.data.unit])
const change = computed(() => weekChange(props.data.graph))
const spark = computed(() => change.value ? sparkPath(change.value.points, 56, 16) : '')
const fake = computed(() => fakeCheck(props.data.graph))

function total (n: number) {
  return totalText(n, props.data.each, props.data.unit, props.data.divRate)
}
</script>
