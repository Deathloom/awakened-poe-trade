<template>
  <!-- Deathloom fork (30 Dec 2026, ideas C1–C3): a recent patch changes this item's worth -->
  <div v-for="(n, i) in notes" :key="i" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900"
    :class="n.tone === 'raise' ? 'text-yellow-300' : 'text-gray-300'"
    title="From GGG's patch notes for this game.">
    <i class="fas mr-1 text-gray-500" :class="n.tone === 'raise' ? 'fa-arrow-up' : 'fa-info-circle'" />{{ n.text }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { itemPatchNotes, type PatchNoteItem } from './item-patch-notes'

const props = defineProps<{ item: PatchNoteItem }>()
const notes = computed(() => itemPatchNotes(props.item))
</script>
