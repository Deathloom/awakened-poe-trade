<template>
  <!-- Deathloom fork (app review wave R, 1 Dec 2026): the league planners (Viscera,
       Temple, Wombgifts) under Reference → League with the Thread planner and
       Challenges; they were Profit sub-tabs. Own chunk each, prices from poe.ninja. -->
  <div class="flex flex-col h-full min-h-0 text-xs">
    <div v-if="ninja.initialLoading()" class="p-2 text-gray-500">Loading prices from poe.ninja…</div>
    <VisceraPlanner v-else-if="which === 'viscera'" :items="all" :money="money" />
    <TemplePlanner v-else-if="which === 'temple'" :items="all" :money="money" />
    <WombgiftValue v-else :items="all" :money="money" />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useMarket } from '../market-history/use-market'

defineProps<{ which: 'viscera' | 'temple' | 'wombgifts' }>()
const VisceraPlanner = defineAsyncComponent(async () => await import('./VisceraPlanner.vue'))
const TemplePlanner = defineAsyncComponent(async () => await import('./TemplePlanner.vue'))
const WombgiftValue = defineAsyncComponent(async () => await import('./WombgiftValue.vue'))
const { all, money, ninja } = useMarket()
ninja.queuePricesFetch()
</script>
