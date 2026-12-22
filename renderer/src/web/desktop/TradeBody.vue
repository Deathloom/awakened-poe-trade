<template>
  <!-- Deathloom fork (layout review step 4): Trade tab. Everything for "I am
       trading right now": whispers and ledger, Market search, Bulk sell.
       Cut list 22 Dec 2026: GGG's trade site inside the window went (Trade buttons open
       it in your browser). -->
  <SubTabView view="trade" :tabs="TABS" :active="active">
    <template #default="{ sub }">
      <TradeCompanionBody v-if="sub === 'whispers'" fill />
      <div v-else-if="sub === 'search'" class="h-full min-h-0 rounded bg-gray-800 overflow-hidden"><MarketSearchBody /></div>
      <!-- layout review 22 Dec 2026 (step 4): Bulk sell, was Market (it makes a trade message) -->
      <div v-else-if="sub === 'bulk'" class="h-full min-h-0 rounded bg-gray-800 overflow-hidden flex flex-col text-sm"><MarketBulk /></div>
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import SubTabView from './SubTabView.vue'
import { TRADE_TABS } from './tabs'
import { LazyTradeCompanionBody as TradeCompanionBody, LazyMarketSearchBody as MarketSearchBody } from '../ui/LazyBodies'

const MarketBulk = defineAsyncComponent(async () => await import('../market-history/MarketBulk.vue'))
// active: false while the Trade tab is kept open behind another tab
withDefaults(defineProps<{ active?: boolean }>(), { active: true })
const TABS = TRADE_TABS
</script>
