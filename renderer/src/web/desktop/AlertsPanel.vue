<template>
  <!-- Deathloom fork (app review wave S2): price alerts and the ones that fired, as
       their own All tab panel (also at the top of Market → Watched) -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 p-1 text-sm leading-tight text-gray-200">
    <PriceAlertsSummary />
    <div v-if="!alerts.state.value.rules.length && !alerts.state.value.fired.length" class="p-1 text-xs text-gray-500">
      <i class="fas fa-bell mr-1" />No price alerts yet. Add one with the bell on a Market → Watched row, or on a Market → Shopping row with ⋯ → Price line above / below….
    </div>
  </div>
</template>

<script setup lang="ts">
import PriceAlertsSummary from '../market-history/PriceAlertsSummary.vue'
import { usePriceAlerts } from '../market-history/price-alerts-store'

const alerts = usePriceAlerts()
</script>
