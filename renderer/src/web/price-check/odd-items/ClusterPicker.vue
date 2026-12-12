<template>
  <!-- Deathloom fork (W6 rest; idea from guybnd/woke-poe-trade, MIT; own rewrite):
       price the same cluster jewel (size, passives, item level) with another enchant -->
  <div v-if="options.length && filter" class="flex items-center gap-2 mb-2 text-sm">
    <span class="text-gray-400 shrink-0" title="Search the same jewel (size, passive count, item level) with another enchant. Press Search after picking.">Cluster type</span>
    <select class="rounded bg-gray-900 px-1 py-0.5 flex-1 min-w-0" :value="filter.statRef" @change="pick(($event.target as HTMLSelectElement).value)">
      <option v-for="o of options" :key="o.ref" :value="o.ref">{{ o.name }}</option>
    </select>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { STAT_BY_REF_V2 } from '@/assets/data'
import type { ParsedItem } from '@/parser'
import type { FilterOrGroup, StatFilter } from '../filters/interfaces'
import { CLUSTER_ENCHANT_PREFIX, clusterEnchants } from './cluster-picker'

const props = defineProps<{
  item: ParsedItem
  stats: FilterOrGroup[]
}>()

const options = computed(() => clusterEnchants(props.item.info.refName))
const filter = computed(() => props.stats.find((s): s is StatFilter =>
  !s.group && s.statRef.startsWith(CLUSTER_ENCHANT_PREFIX)) ?? null)

function pick (ref: string) {
  const f = filter.value
  const stat = STAT_BY_REF_V2(ref)
  if (!f || !stat || !('trade' in stat)) return
  const ids = stat.trade.ids.enchant
  if (!ids?.length) return
  f.statRef = stat.ref
  f.tradeId = ids
  f.text = stat.matchers[0]?.string ?? stat.ref
  f.disabled = false
}
</script>
