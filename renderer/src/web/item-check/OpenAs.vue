<template>
  <!-- Deathloom fork (hotkey consolidation, 2 Dec 2026): one Check key, the rest are here -->
  <select v-if="options.length" class="bg-gray-900 text-gray-300 text-sm rounded border border-gray-700 px-1 py-0.5 pointer-events-auto"
    title="Open this item another way (these used to need their own hotkey)" :value="''" @change="pick">
    <option value="" disabled>Open as…</option>
    <option v-for="o of options" :key="o.id" :value="o.id">{{ o.label }}</option>
  </select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import type { ParsedItem } from '@/parser'
import { isMapLike, itemNameFromText, openAsOptions, type OpenAsId } from '@ipc/check-route'
import * as actions from './hotkeyable-actions'

const props = defineProps<{
  clipboard: string
  item: ParsedItem | null
  // 'info': the Check key's second view of a waystone / essence (not in the list)
  current: OpenAsId | 'info'
  position: { x: number, y: number }
}>()
// before another card opens: the parent keeps the overlay up (the player is on it)
const emit = defineEmits<{ switch: [] }>()

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')

const options = computed(() => {
  const it = props.item
  return openAsOptions(game.value, {
    current: props.current,
    mapLike: it ? isMapLike(it.category, it.rarity, it.info.refName) : false,
    craftable: Boolean(it && it.info.craftable && !it.isCorrupted && !it.isMirrored),
    hasName: Boolean(it) || itemNameFromText(props.clipboard) != null
  })
})

const TARGET: Partial<Record<OpenAsId, string>> = {
  'price': 'price-check',
  'map': 'item-check',
  'loot-filter': 'loot-filter',
  'board': 'board-post',
  'value-bag': 'value-bag'
}

function pick (e: Event) {
  const el = e.target as HTMLSelectElement
  const id = el.value as OpenAsId
  el.value = ''
  const target = TARGET[id]
  if (target) {
    emit('switch')
    Host.selfDispatch({
      name: 'MAIN->CLIENT::item-text',
      payload: { target, clipboard: props.clipboard, position: props.position, focusOverlay: true, openAs: true }
    })
  } else if (id === 'wiki') {
    actions.openWikiText(props.clipboard, props.item)
  } else if (id === 'poedb') {
    actions.openPoedbText(props.clipboard, props.item)
  } else if (id === 'coe' && props.item) {
    actions.openCoE(props.item)
  } else if (id === 'similar') {
    actions.findSimilarText(props.clipboard, props.item)
  }
}
</script>
