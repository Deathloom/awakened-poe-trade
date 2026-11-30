<template>
  <table v-if="rows" :class="$style.ladder">
    <tr v-for="row of rows" :key="row.tier"
      :class="{ [$style.current]: row.current, [$style.tooHigh]: row.tooHigh && !row.current }">
      <td :class="$style.tier">T{{ row.tier }}</td>
      <td :class="$style.text">{{ row.text }}</td>
      <td :class="$style.level" :title="row.name">ilvl {{ row.level }}</td>
    </tr>
  </table>
</template>

<script setup lang="ts">
// Deathloom fork (W3): all tiers of the hovered mod for this base, the item's own
// tier marked, tiers its item level can't roll greyed.
import { ref, watchEffect } from 'vue'
import { loadModTiers, tierLadder, type TierModInfo, type TierRow } from './mod-tiers'

const props = defineProps<{
  game: 'poe1' | 'poe2'
  info: TierModInfo
  baseName?: string
  itemLevel?: number
}>()

const rows = ref<TierRow[] | null>(null)

watchEffect(async () => {
  const { game, info, baseName, itemLevel } = props
  rows.value = null
  if (!baseName || !info.name) return
  const data = await loadModTiers(game)
  if (!data || props.baseName !== baseName || props.info !== info) return
  rows.value = tierLadder(data, baseName, info, itemLevel)
})
</script>

<style lang="postcss" module>
.ladder {
  @apply text-xs leading-tight text-gray-500 mt-1 mb-0.5;
  border-collapse: collapse;
}
.ladder td {
  @apply py-px align-top;
}
.tier {
  @apply pr-2 whitespace-nowrap;
}
.text {
  @apply pr-3 whitespace-pre-line;
}
.level {
  @apply whitespace-nowrap text-right;
}
.current {
  @apply text-yellow-400;
}
.tooHigh {
  @apply text-gray-700;
}
</style>
