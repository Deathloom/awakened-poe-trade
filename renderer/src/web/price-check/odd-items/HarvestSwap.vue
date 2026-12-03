<template>
  <!-- Deathloom fork (W6 rest): is a Harvest swap worth it for this one? (PoE1) -->
  <div v-if="swap" class="mx-4 mb-2 text-sm text-gray-400 leading-snug"
    title="Harvest (Horticrafting station) can change it into a different random one of its kind. poe.ninja prices; GGG publishes no weights, so every outcome counts as equally likely. Lifeforce cost not counted.">
    <i class="fas fa-seedling text-green-500 mr-1" />Harvest swap to another {{ swap.group.label }}:
    average <b class="text-gray-200">{{ fmt(swap.average) }}</b>
    <template v-if="swap.gain != null">
      <span v-if="swap.gain > 0" class="text-green-400"> (+{{ fmt(swap.gain) }}, worth a try)</span>
      <span v-else class="text-gray-500"> (keep it: yours is worth {{ fmt(swap.own!) }})</span>
    </template>
    <div class="text-xs text-gray-500 truncate">
      Best {{ swap.best.name }} {{ fmt(swap.best.chaos) }} · worst {{ swap.worst.name }} {{ fmt(swap.worst.chaos) }} · {{ swap.kinds }} kinds, equal odds, lifeforce not counted
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { usePoeninja, displayRounding } from '@/web/background/Prices'
import { harvestSwap } from './harvest-swap'

const props = defineProps<{ name: string }>()

const { allItems, autoCurrency, dbVersion } = usePoeninja()
const swap = computed(() => {
  if (dbVersion.value < 0) return null
  return harvestSwap(props.name, allItems())
})
function fmt (value: number): string {
  const v = autoCurrency(value)
  return `${displayRounding(v.min, true)} ${v.currency}`
}
</script>
