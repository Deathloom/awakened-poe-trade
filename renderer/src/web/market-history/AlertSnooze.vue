<template>
  <!-- Deathloom fork (100 ideas #4): snooze one price alert for an hour or a day -->
  <span v-if="!IS_OTHER_DEVICE" class="inline-flex items-center gap-x-1 shrink-0">
    <template v-if="snoozed">
      <span class="text-gray-500" :title="`No alert until ${until}; it can fire as soon as the snooze ends`"><i class="fas fa-bell-slash mr-1" />until {{ until }}</span>
      <button class="ui-btn ui-btn-quiet px-1 py-0" title="End the snooze now" @click="alerts.snooze(rule.id, 0)">Wake</button>
    </template>
    <template v-else>
      <button class="ui-btn ui-btn-quiet px-1 py-0" title="No alert for an hour" aria-label="Snooze for an hour" @click="alerts.snooze(rule.id, 60)"><i class="fas fa-bell-slash mr-1" />1 h</button>
      <button class="ui-btn ui-btn-quiet px-1 py-0" title="No alert for a day" aria-label="Snooze for a day" @click="alerts.snooze(rule.id, 1440)">1 day</button>
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { isSnoozed, type PriceAlertRule } from '@ipc/price-alerts'
import { usePriceAlerts, IS_OTHER_DEVICE } from './price-alerts-store'

const props = defineProps<{ rule: PriceAlertRule }>()
const alerts = usePriceAlerts()
const snoozed = computed(() => isSnoozed(props.rule, alerts.now.value))
const until = computed(() => {
  const t = props.rule.snoozedUntil ?? 0
  const d = new Date(t)
  const sameDay = new Date().toDateString() === d.toDateString()
  return d.toLocaleString(undefined, sameDay ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' })
})
</script>
