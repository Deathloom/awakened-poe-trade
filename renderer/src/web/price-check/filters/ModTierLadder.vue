<template>
  <table v-if="rows" :class="$style.ladder">
    <tr v-for="row of rows" :key="row.tier"
      :class="{ [$style.current]: row.current, [$style.tooHigh]: row.tooHigh && !row.current }">
      <td :class="$style.tier">T{{ row.tier }}</td>
      <td :class="$style.text">{{ row.text }}</td>
      <td :class="$style.level" :title="row.name">ilvl {{ row.level }}</td>
      <td v-if="hasWeights" :class="$style.rarity" :title="rarityTitle(row)">{{ row.oneIn ? `1 in ${row.oneIn}` : '' }}</td>
    </tr>
    <tr v-if="note">
      <td colspan="4" :class="note.stale ? $style.staleNote : $style.note">{{ note.text }}</td>
    </tr>
  </table>
</template>

<script setup lang="ts">
// Deathloom fork (W3): all tiers of the hovered mod for this base, the item's own
// tier marked, tiers its item level can't roll greyed. Rows come from
// useTierLadders (use-tier-ladders.ts).
// Spawn weights (PoE1): "1 in N" = roughly how many prefix (or suffix) rolls on
// this base, at the item's level, give that tier.
import { computed } from 'vue'
import { AppConfig } from '@/web/Config'
import { tierSource, tierSourceNote, type TierRow } from './mod-tiers'

const props = defineProps<{
  rows?: TierRow[] | null
}>()

// idea D2: which game data the tiers come from, yellow when older than the game's patch
const note = computed(() => {
  const game = AppConfig().game
  return tierSourceNote(game, tierSource[game])
})
const hasWeights = computed(() => props.rows?.some(r => r.weight) ?? false)

function rarityTitle (row: TierRow) {
  if (!row.weight) return undefined
  return row.oneIn
    ? `Spawn weight ${row.weight}: about 1 in ${row.oneIn} new affixes of this kind (prefix or suffix) on this base at this item level`
    : `Spawn weight ${row.weight} (item level too low to roll it)`
}
</script>
<style lang="postcss" module>
.ladder {
  @apply text-xs leading-tight text-gray-400 mt-1 mb-0.5;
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
.rarity {
  @apply pl-3 whitespace-nowrap text-right text-gray-500;
}
.current {
  @apply text-yellow-400;
}
.note {
  @apply pt-1 text-gray-500;
}
.staleNote {
  @apply pt-1 text-yellow-500;
}
.current .rarity {
  @apply text-yellow-400;
}
.tooHigh {
  @apply text-gray-600;
}
</style>
