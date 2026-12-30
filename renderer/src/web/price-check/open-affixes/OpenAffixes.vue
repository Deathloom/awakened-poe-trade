<template>
  <!-- Deathloom fork (30 Dec 2026, idea D7): open prefixes and suffixes for crafting -->
  <div v-if="open" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900 text-gray-300"
    :title="`From the item text: a ${maxNote} item has up to ${open.maxEach} prefix${open.maxEach === 1 ? '' : 'es'} and ${open.maxEach} suffix${open.maxEach === 1 ? '' : 'es'}. Crafted and fractured modifiers count too.`">
    <i class="fas fa-hammer mr-1 text-gray-500" />{{ text }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { openAffixes, openAffixText, type AffixItem } from './open-affixes'

const props = defineProps<{ item: AffixItem }>()
const open = computed(() => openAffixes(props.item))
const text = computed(() => open.value ? openAffixText(open.value) : '')
const maxNote = computed(() => (props.item.rarity ?? '').toLowerCase())
</script>
