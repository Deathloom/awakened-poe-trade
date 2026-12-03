<template>
  <!-- Deathloom fork (app review wave S2): price lines and the alerts that fired, as
       their own All tab panel (also at the top of Market → Watched) -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 p-1 text-sm leading-tight text-gray-200">
    <PriceAlertsSummary />
    <div v-if="!alerts.state.value.rules.length && !alerts.state.value.fired.length" class="p-1 text-xs text-gray-500">
      <i class="fas fa-bell mr-1" />No price lines yet. Market → Watched or Shopping → ⋯ → Price line above / below… on a row.
    </div>
  </div>
</template>

<script setup lang="ts">
import PriceAlertsSummary from '../market-history/PriceAlertsSummary.vue'
import { usePriceAlerts } from '../market-history/price-alerts-store'

const alerts = usePriceAlerts()
</script>
