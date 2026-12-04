<template>
  <!-- Deathloom fork (Ctrl+D next-press hint, 4 Dec 2026): what the Check key does next on this item -->
  <div v-if="text" class="text-xs text-gray-500 leading-snug truncate" :title="line">
    <span class="bg-gray-700 text-gray-300 rounded px-1">{{ key }}</span> again: {{ text }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AppConfig } from '@/web/Config'
import type { PriceCheckWidget } from '@/web/overlay/widgets'
import { nextPressHint, type CheckView, type ToggleKind } from '@ipc/check-route'

const props = defineProps<{ kind: ToggleKind | null, view: CheckView }>()

const key = computed(() => {
  const pc = AppConfig<PriceCheckWidget>('price-check')
  return pc?.hotkey ? `${pc.hotkeyHold} + ${pc.hotkey}` : 'Check key'
})
const text = computed(() => nextPressHint(props.kind, props.view))
const line = computed(() => `${key.value} again: ${text.value}`)
</script>
