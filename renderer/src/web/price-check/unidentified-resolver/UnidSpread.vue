<template>
  <!-- Deathloom fork (W6 rest): an unidentified unique whose identified copies are
       priced very differently (Watcher's Eye, Forbidden jewels, Timeless jewels) -->
  <div v-if="spread" class="mx-4 mb-2 text-sm text-gray-400 leading-snug"
    title="Every version of this unique poe.ninja prices (its variants: mods, ascendancy, seed…). Identifying it decides which one you get.">
    Identified, it's worth <b class="text-gray-200">{{ fmt(spread.low) }}</b> to <b class="text-gray-200">{{ fmt(spread.high) }}</b>
    <span class="text-gray-600">({{ spread.versions }} versions on poe.ninja)</span>
    <div class="text-xs text-gray-500 truncate">
      Dearest: <template v-for="(t, i) of spread.top" :key="i">{{ i ? ' · ' : '' }}{{ t.variant || name }} {{ fmt(t.chaos) }}</template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { usePoeninja, displayRounding } from '@/web/background/Prices'
import { AppConfig } from '@/web/Config'
import { identifiedSpread } from './unid-gamble'

const props = defineProps<{
  name: string
  show: boolean
}>()

const { allItems, autoCurrency, dbVersion } = usePoeninja()
const spread = computed(() => {
  if (dbVersion.value < 0 || !props.show) return null
  return identifiedSpread(props.name, allItems())
})
function fmt (value: number): string {
  const v = autoCurrency(value)
  // PoE2 poe.ninja values are in exalted orbs
  const unit = v.currency === 'chaos' && AppConfig().game === 'poe2' ? 'ex' : v.currency
  return `${displayRounding(v.min, true)} ${unit}`
}
</script>
