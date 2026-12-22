<template>
  <!-- Deathloom fork (22 Dec idea 23): which uncut gem level to buy for your level (PoE2) -->
  <div class="rounded px-2 py-1.5 mt-2 bg-gray-900 text-xs">
    <div class="lg-head flex items-baseline gap-x-2"><i class="fas fa-gem text-gray-500" />
      <span>Uncut gem level to buy</span><GameTag game="poe2" />
      <span class="ml-auto flex items-center gap-x-1 text-gray-400">
        <label for="uncut-level">Character level</label>
        <input id="uncut-level" v-model.number="level" type="number" min="1" max="100" class="w-12 bg-gray-800 rounded px-1 tabular-nums">
      </span>
    </div>
    <div class="flex gap-x-1 mb-0.5">
      <button v-for="k of UNCUT_KINDS" :key="k" class="ui-btn ui-btn-quiet" :class="{ 'ui-btn-on': kind === k }" @click="kind = k">{{ k }} gems</button>
    </div>
    <div v-if="advice.pick" class="text-gray-200">
      Buy <b>{{ advice.pick.name }}</b><span v-if="advice.pick.price != null" class="text-gray-400"> · about {{ fmt(advice.pick.price) }} ex</span>
    </div>
    <div v-else class="text-gray-500">No poe.ninja prices for these gems in the selected league yet. Highest you can use: level {{ advice.max }}.</div>
    <div v-if="advice.cheaperNote" class="text-gray-400">{{ advice.cheaperNote }}</div>
    <div class="flex flex-wrap gap-x-3 text-gray-400 tabular-nums">
      <span v-for="r of advice.rows" :key="r.level">Level {{ r.level }}: {{ r.price != null ? `${fmt(r.price)} ex` : 'no price' }}</span>
    </div>
    <div class="lg-sub">
      Level {{ advice.max }} is the highest your character can use at level {{ level }}.<template v-if="next"> Level {{ next.level }} unlocks at character level {{ next.at }}.</template>
      Prices: poe.ninja, in exalted. Support gems are left out (they come in tiers, not levels).
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GameTag from '@/web/ui/GameTag.vue'
import { usePoeninja } from '@/web/background/Prices'
import { loadCharLevels, currentChar } from '@/web/companion/char-level'
import { nextUnlock, uncutAdvice, UNCUT_KINDS, type UncutKind } from './uncut-gems'

const ninja = usePoeninja()
const fromLog = () => currentChar(loadCharLevels())?.level
const level = ref<number>(fromLog() ?? 1)
const kind = ref<UncutKind>('Skill')
watch(level, (v) => { if (typeof v !== 'number' || !Number.isFinite(v)) level.value = 1 })
const lv = computed(() => Math.min(100, Math.max(1, Math.round(level.value || 1))))
// dbVersion: recomputes once poe.ninja prices load or refresh
const advice = computed(() => ninja.dbVersion.value >= 0
  ? uncutAdvice(lv.value, kind.value, (name) => ninja.findPriceByQuery({ ns: 'ITEM', name, variant: undefined })?.chaos)
  : uncutAdvice(lv.value, kind.value, () => undefined))
const next = computed(() => nextUnlock(lv.value))
const fmt = (v: number) => v >= 100 ? Math.round(v).toLocaleString('en') : v >= 10 ? v.toFixed(0) : v.toFixed(1)
</script>
