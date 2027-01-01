<template>
  <!-- Deathloom fork (W6 rest): not in Orbhoarder's data yet, search it anyway -->
  <div v-if="q" class="mx-4 mb-4 p-2 rounded border border-dashed border-gray-600 text-sm text-gray-400">
    <div>Not in Orbhoarder's item data yet (new league item?). You can still look it up:</div>
    <div class="text-gray-200 truncate">{{ q.label }}</div>
    <div v-if="ninja" class="text-gray-400">poe.ninja: <b class="text-gray-200">{{ ninja }}</b></div>
    <div class="flex gap-2 mt-1">
      <button class="btn" :disabled="!league" :title="!league ? 'Pick a league first (Settings → Price check)' : undefined" @click="openTrade">Trade search <i class="fas fa-external-link-alt text-xs" /></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getTradeEndpoint } from '../trade/common'
import { openTradeLink } from '@/web/desktop/trade-tab'
import { useLeagues } from '@/web/background/Leagues'
import { usePoeninja, displayRounding } from '@/web/background/Prices'
import { unknownItemQuery, unknownItemTradeUrl } from './unknown-item'

const props = defineProps<{ rawText: string }>()

const leagues = useLeagues()
const league = computed(() => leagues.selectedId.value)
const q = computed(() => unknownItemQuery(props.rawText))

const { allItems, autoCurrency, dbVersion } = usePoeninja()
const ninja = computed(() => {
  if (dbVersion.value < 0 || !q.value) return null
  const name = q.value.query.name ?? q.value.query.type ?? q.value.query.term
  if (!name) return null
  const hit = allItems().filter(l => l.name === name && l.chaos > 0).sort((a, b) => a.chaos - b.chaos)[0]
  if (!hit) return null
  const v = autoCurrency(hit.chaos)
  return `${displayRounding(v.min, true)} ${v.currency}`
})

function openTrade () {
  if (!q.value || !league.value) return
  openTradeLink(unknownItemTradeUrl(getTradeEndpoint(), league.value, q.value.query))
}
</script>
