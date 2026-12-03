<template>
  <!-- Deathloom fork (Check key toggle, 3 Dec 2026): the second Check key press on a PoE2
       waystone or an essence (both games): its mods / what it does, from the copied text -->
  <div class="bg-gray-800 text-gray-200 rounded px-3 py-2 text-sm" style="max-width: 28rem;">
    <div class="font-bold text-base mb-1">{{ name }}</div>
    <poe2-waystone-warnings v-if="kind === 'waystone'" :raw-text="clipboard" class="mb-2" />
    <div v-for="(sec, i) of sections" :key="i" :class="{ 'border-t border-gray-700 mt-1 pt-1': i > 0 }">
      <div v-for="(l, j) of sec" :key="j">{{ l }}</div>
    </div>
    <div v-if="!sections.length" class="text-gray-500">Nothing more to show for this item.</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { itemNameFromText, type ToggleKind } from '@ipc/check-route'
import Poe2WaystoneWarnings from '../price-check/Poe2WaystoneWarnings.vue'

const props = defineProps<{ clipboard: string, kind: ToggleKind | null }>()

const name = computed(() => {
  const n = itemNameFromText(props.clipboard)
  return n ? (n.base && n.base !== n.name ? `${n.name}, ${n.base}` : n.name) : ''
})

// the copied text's blocks, without the header (class / rarity / name), stack size
// and the usage hints at the end
const SKIP = /^(Stack Size|Item Class|Rarity|Right click|Right-click|Shift click|Place into|Travel to this Map|Can be used in|Use this item)/i
const sections = computed(() => props.clipboard
  .split(/\r?\n--------\r?\n/)
  .slice(1)
  .map(sec => sec.split(/\r?\n/).map(l => l.trim()).filter(l => l && !SKIP.test(l)))
  .filter(sec => sec.length))
</script>
