<template>
  <!-- Deathloom fork (N6): league-start gear plan. What to buy at each budget, cheapest first. -->
  <div v-if="plan.length > 1" class="px-2 pb-1 shrink-0">
    <button class="ui-btn ui-btn-quiet px-0 text-gray-400" :title="'What to buy first when money is short: the cheapest items first, grouped by what you have spent in total once you own them'" @click="open = !open">
      <i class="fas mr-1" :class="open ? 'fa-caret-down' : 'fa-caret-right'" />Budget plan ({{ plan.length }} steps)</button>
    <div v-if="open" class="mt-0.5 space-y-0.5">
      <div v-for="(s, i) of plan" :key="i" class="flex items-baseline gap-2">
        <span class="w-20 shrink-0 text-gray-400">{{ s.upTo == null ? 'Later' : `Up to ${money(s.upTo)}` }}</span>
        <span class="flex-1 min-w-0 text-gray-200">{{ s.items.map(it => it.label).join(', ') }}</span>
        <span class="text-gray-500 font-mono shrink-0" title="Spent in total once you have these">{{ money(s.spent) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { budgetPlan } from './market-tools'

const props = defineProps<{ items: Array<{ label: string, chaos: number }>, divine: number | undefined, money: (chaos: number) => string }>()
const open = ref(false)
const plan = computed(() => budgetPlan(props.items, props.divine))
</script>
