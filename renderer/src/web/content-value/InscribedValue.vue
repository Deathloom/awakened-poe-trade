<template>
  <!-- Deathloom fork (Content value): is this Inscribed Ultimatum worth running? (PoE1) -->
  <div v-if="parsed" class="mx-4 mb-2 text-sm text-gray-400 leading-snug"
    title="poe.ninja prices (cheapest listed version). A doubled stack counts in full: you get 2× what you put in. Fail the trial and the sacrifice is lost.">
    <div class="flex items-baseline gap-2">
      <i class="fas fa-dungeon text-yellow-500" />
      <span>Inscribed Ultimatum<template v-if="parsed.monsterLife != null"> · {{ parsed.monsterLife }}% tier</template><template v-if="parsed.areaLevel"> · area level {{ parsed.areaLevel }}</template></span>
      <span class="ml-auto font-bold" :class="value.verdict === 'worth' ? 'text-green-400' : value.verdict === 'skip' ? 'text-red-400' : 'text-gray-300'">
        {{ value.verdict === 'worth' ? 'Worth it' : value.verdict === 'skip' ? 'Skip' : 'Check' }}</span>
    </div>
    <div class="text-xs">
      Reward <b class="text-gray-200">{{ value.rewardText }}</b><template v-if="value.reward != null"> = {{ fmt(value.reward) }}</template>
      · sacrifice <b class="text-gray-200">{{ value.sacrificeText }}</b><template v-if="value.sacrifice != null"> = {{ fmt(value.sacrifice) }}</template>
      <template v-if="value.profit != null"> · <span :class="value.profit > 0 ? 'text-green-400' : 'text-red-400'">{{ value.profit > 0 ? '+' : '' }}{{ fmt(value.profit) }}</span></template>
    </div>
    <div v-if="value.note" class="text-xs text-gray-500">{{ value.note }}</div>
    <div v-if="flags.length" class="text-xs mt-0.5">
      <span v-for="f of flags" :key="f.mod" class="inline-block mr-2"
        :class="f.flag.danger ? 'text-red-400' : 'text-gray-500'" :title="f.flag.reason">
        <i class="fas" :class="f.flag.danger ? 'fa-exclamation-triangle' : 'fa-check'" /> {{ f.mod }}</span>
    </div>
    <div v-if="value.verdict === 'worth' && value.sacrifice" class="text-xs text-gray-500">Fail and you lose {{ fmt(value.sacrifice) }}.</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { usePoeninja, displayRounding } from '@/web/background/Prices'
import { notesState } from '@/web/pob/build-notes'
import { buildTraits } from '@/web/map-check/build-map-rules'
import { parseInscribedUltimatum, valueInscribedUltimatum, ultimatumModFlag } from './ultimatum'

const props = defineProps<{ rawText: string }>()

const { allItems, autoCurrency, dbVersion } = usePoeninja()
const parsed = computed(() => parseInscribedUltimatum(props.rawText))
const value = computed(() => {
  if (dbVersion.value < 0 || !parsed.value) return valueInscribedUltimatum({ sacrifice: null, reward: null, mods: [] }, [])
  return valueInscribedUltimatum(parsed.value, allItems())
})
// same build profile as the map check (none saved: general dangers only)
const traits = computed(() => {
  const p = notesState.value?.profile
  return p && p.stats.Life != null ? buildTraits(p) : null
})
const flags = computed(() => (parsed.value?.mods ?? [])
  .map(mod => ({ mod, flag: ultimatumModFlag(mod, traits.value) }))
  .filter((f): f is { mod: string, flag: NonNullable<typeof f.flag> } => f.flag != null && (f.flag.danger || traits.value != null)))
function fmt (chaos: number): string {
  const v = autoCurrency(chaos)
  return `${displayRounding(v.min, true)} ${v.currency}`
}
</script>
