<template>
  <!-- Deathloom fork: says which game something is for (PoE1, PoE2 or both). Used on every
       tab, panel, setting and menu item that isn't obviously for both games. -->
  <span class="inline-flex items-center shrink-0 rounded px-1 text-xs font-medium leading-4 align-middle border"
    :class="cls" :title="title">{{ text }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  game: 'poe1' | 'poe2' | 'both'
  // "PoE1 only" / "PoE2 only": for a row that the other game's card shows as not available
  only?: boolean
  // UI review 13 Dec 2026: own words and hover text (e.g. "In game: PoE2" on the top bar)
  label?: string
  tip?: string
}>()

const text = computed(() => props.label ?? (props.game === 'both'
  ? 'PoE1 + PoE2'
  : `${props.game === 'poe1' ? 'PoE1' : 'PoE2'}${props.only ? ' only' : ''}`))
const title = computed(() => props.tip ?? (props.game === 'both'
  ? 'Applies to Path of Exile 1 and Path of Exile 2'
  : `Applies to Path of Exile ${props.game === 'poe1' ? '1' : '2'} only`))
const cls = computed(() => props.game === 'poe1'
  ? 'border-orange-700 text-orange-300 bg-orange-900/30'
  : props.game === 'poe2'
    ? 'border-teal-700 text-teal-300 bg-teal-900/30'
    : 'border-gray-600 text-gray-300 bg-gray-800')
</script>
