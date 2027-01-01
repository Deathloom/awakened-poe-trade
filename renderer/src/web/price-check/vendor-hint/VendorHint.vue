<template>
  <!-- Deathloom fork (1 Jan 2027, idea D4): vendor recipe hint, only when it pays -->
  <div v-if="hint" class="mb-2 px-2 py-1 rounded bg-gray-900 text-sm flex items-start gap-x-2">
    <i class="fas fa-store text-gray-400 mt-0.5" aria-hidden="true" />
    <span>Vendor recipe: selling {{ hint.give }} to any vendor gives <b>{{ hint.get }}</b>, about <b>{{ round(hint.value) }} chaos</b> at poe.ninja prices. <span class="text-gray-500">Worth it if the listings below are lower.</span></span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ParsedItem } from '@/parser'
import { usePoeninja, displayRounding } from '@/web/background/Prices'
import { vendorHint } from './vendor-hint'

const props = defineProps<{ item: ParsedItem }>()
const ninja = usePoeninja()
const hint = computed(() => vendorHint({
  category: props.item.category,
  quality: props.item.quality,
  linked: props.item.sockets?.linked,
  isCorrupted: !!props.item.isCorrupted,
  isMirrored: !!props.item.isMirrored,
  name: props.item.info.refName
}, (name) => ninja.findPriceByQuery({ ns: 'ITEM', name, variant: undefined })?.chaos))
function round (v: number) { return displayRounding(v) }
</script>
