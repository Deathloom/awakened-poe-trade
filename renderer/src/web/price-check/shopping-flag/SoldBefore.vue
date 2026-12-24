<template>
  <!-- Deathloom fork (N15): what you sold this item for before (your trade ledger) -->
  <!-- 100 ideas #15: and what you paid for it in the last 30 days -->
  <div v-if="bought" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900 text-gray-300"
    :title="`From your trade ledger (Trade → Whispers and ledger), last buy ${new Date(bought.lastAt).toLocaleDateString()}.`">
    <i class="fas fa-shopping-bag mr-1 text-gray-500" />{{ boughtText(bought) }}
  </div>
  <div v-if="stat" class="mx-4 mt-2 px-2 py-1 rounded bg-gray-900 text-gray-300"
    :title="`From your trade ledger (Trade → Whispers and ledger), last sale ${new Date(stat.lastAt).toLocaleDateString()}. A price that sold before is a good place to list it.`">
    <i class="fas fa-history mr-1 text-gray-500" />{{ soldText(stat) }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { loadLedger } from '@/web/companion/ledger'
import { soldStats, soldText, boughtStats, boughtText } from '@/web/companion/sold-history'

const props = defineProps<{ name: string | undefined }>()
const ledger = computed(() => props.name ? loadLedger() : [])
const stat = computed(() => props.name ? soldStats(ledger.value, props.name) : null)
const bought = computed(() => props.name ? boughtStats(ledger.value, props.name, Date.now()) : null)
</script>
