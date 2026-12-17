<template>
  <!-- Deathloom fork (17 Dec 2026): what the item is worth, in one plain line -->
  <div class="mb-2 mx-2 px-2 py-1 rounded bg-gray-900 flex items-center gap-2" :title="headline ? headline.detail : ''">
    <template v-if="headline">
      <img v-if="icon" :src="icon" alt="" class="w-6 h-6 -my-1 shrink-0">
      <div class="min-w-0">
        <div class="text-base text-gray-100 leading-tight">{{ headline.text }}</div>
        <div class="text-xs text-gray-500 leading-tight">{{ headline.detail }}</div>
      </div>
    </template>
    <div v-else class="text-gray-500">{{ waiting ? 'Working out the price…' : (emptyText ?? 'No sellers to price it from yet.') }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { currencyIcon } from '@/web/ui/icons'
import type { Headline } from './price-headline'

const props = defineProps<{
  headline: Headline | null
  game: 1 | 2
  waiting?: boolean
  emptyText?: string
}>()

const icon = computed(() => {
  const c = props.headline?.currency
  return c === 'chaos' || c === 'exalted' || c === 'divine' ? currencyIcon(c, props.game) : null
})
</script>
