<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 2): League → Rewards. Content value
       (was Profit → Content value in the window; the Profit panel in game keeps it too) -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800 text-xs">
    <div class="flex items-center gap-1 px-2 py-1 border-b border-gray-700 shrink-0">
      <span class="lg-head mr-1"><i class="fas fa-scroll mr-1 text-gray-500" />Rewards</span>
      <GameTag :game="poe2 ? 'poe2' : 'poe1'" />
      <span class="ml-auto text-gray-500">{{ league ?? 'no league' }}<span v-if="divine"> · 1 div = {{ Math.round(divine) }} {{ unit.short }}</span></span>
    </div>
    <div v-if="ninja.initialLoading()" class="p-2 text-gray-500">Loading prices from poe.ninja…</div>
    <ContentValue v-else :items="all" :money="money" :divine="divine" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onUnmounted } from 'vue'
import { usePoeninja } from '@/web/background/Prices'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { coreUnitFor } from '../market-history/core-unit'

const ContentValue = defineAsyncComponent(async () => await import('./ContentValue.vue'))
const poe2 = computed(() => AppConfig().game === 'poe2')
const unit = computed(() => coreUnitFor(AppConfig().game))
const ninja = usePoeninja()
const leagues = useLeagues()
const league = computed(() => leagues.selectedId.value)
const divine = computed(() => ninja.xchgRate.value)
onUnmounted(ninja.keepPricesFresh())
const all = computed(() => ninja.dbVersion.value < 0 ? [] : ninja.allItems())
// same wording as the Profit panel's prices
function money (chaos: number) {
  const d = divine.value
  const u = unit.value.short
  if (d && Math.abs(chaos) >= d) return `${(chaos / d).toFixed(1)} div`
  return chaos >= 10 || chaos <= -10 ? `${Math.round(chaos)} ${u}` : `${Math.round(chaos * 10) / 10} ${u}`
}
</script>
