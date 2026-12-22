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
    <!-- 22 Dec ideas #3: what this line said the last time you checked the same item -->
    <div v-if="before" class="ml-auto text-xs text-gray-500 text-right leading-tight shrink-0" title="What this price line said the last time you checked this same item (kept on this PC)">
      <div>Last time ({{ before.when }})</div>
      <div class="text-gray-400">{{ before.text }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { currencyIcon } from '@/web/ui/icons'
import type { Headline } from './price-headline'
import { loadMemos, earlier, saveMemo, ago } from './last-checked'

const props = defineProps<{
  headline: Headline | null
  game: 1 | 2
  waiting?: boolean
  emptyText?: string
  // 22 Dec ideas #3: which item this is (itemMemoKey); none = nothing remembered
  memoKey?: string | null
}>()

// The earlier check is read once per item, before this check's line is saved over it.
const before = ref<{ text: string, when: string } | null>(null)
let saved = ''
watch(() => props.memoKey, (key) => {
  saved = ''
  const now = Date.now()
  const m = key ? earlier(loadMemos(), key, now) : null
  before.value = m ? { text: m.text, when: ago(m.at, now) } : null
}, { immediate: true })
watch(() => [props.memoKey, props.headline?.text] as const, ([key, text]) => {
  if (!key || !text || saved === key) return
  saved = key
  saveMemo(key, text)
}, { immediate: true })

const icon = computed(() => {
  const c = props.headline?.currency
  return c === 'chaos' || c === 'exalted' || c === 'divine' ? currencyIcon(c, props.game) : null
})
</script>
