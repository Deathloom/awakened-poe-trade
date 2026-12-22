<template>
  <!-- Deathloom fork (22 Dec idea 22): PoE2 Spirit check. Used and free Spirit from
       Path of Building's numbers for the build; which skills cost what, whether one
       more fits, and what to drop or buy if it doesn't. -->
  <div class="rounded px-2 py-1.5 mt-2 bg-gray-900 text-xs">
    <div class="lg-head flex items-baseline gap-x-2"><i class="fas fa-ghost text-gray-500" />
      <span>Spirit</span><GameTag game="poe2" />
      <span v-if="state" class="ml-auto tabular-nums" :class="state.free < 0 ? 'text-red-400' : 'text-gray-300'">
        {{ state.used }} of {{ state.total }} used · {{ state.free < 0 ? `over by ${-state.free}` : `${state.free} free` }}</span>
    </div>
    <div v-if="!state" class="text-gray-500">This build file has no Spirit numbers yet: open and save it once in Path of Building (PoE2).</div>
    <template v-else>
      <div v-if="state.free < 0" class="text-red-300">Path of Building says the build reserves more Spirit than it has: drop a skill below or find more Spirit.</div>
      <div v-if="skills.length" class="flex flex-wrap gap-x-3 text-gray-400">
        <span v-for="(s, i) of skills" :key="i">{{ s.name }} <span class="text-gray-500 tabular-nums">{{ s.cost }}</span></span>
      </div>
      <div v-else class="text-gray-500">No skill in the build reserves Spirit.</div>
      <div class="flex items-center gap-x-2 mt-1">
        <label for="spirit-fit" class="text-gray-400 shrink-0">Fit one more</label>
        <select id="spirit-fit" v-model="want" class="bg-gray-800 rounded px-1 min-w-0 max-w-[14rem]">
          <option value="">pick a skill…</option>
          <option v-for="n of addable" :key="n" :value="n">{{ n }} ({{ costOf(n) }})</option>
        </select>
      </div>
      <div v-if="fit" class="mt-0.5" role="status">
        <span v-if="fit.fits" class="text-green-400">{{ want }} fits: it needs {{ fit.cost }} and you have {{ state.free }} free.</span>
        <template v-else>
          <span class="text-yellow-300">{{ want }} needs {{ fit.cost }}: {{ fit.need }} more Spirit than you have free.</span>
          <span v-if="fit.drop.length" class="text-gray-400"> Drop {{ fit.drop.map(s => `${s.name} (${s.cost})`).join(' or ') }},</span>
          <span class="text-gray-400"> or </span>
          <button class="text-blue-400 hover:underline" :title="`PoE2 trade: gear with at least +${fit.need} Spirit, cheapest first`" @click="buy(fit.need)">find +{{ fit.need }} Spirit on trade</button>.
        </template>
        <div v-if="tradeError" class="text-red-400">{{ tradeError }}</div>
      </div>
      <div class="lg-sub">Skill costs are PoB-PoE2's base cost at the gem's level (level {{ FIT_LEVEL }} for skills you don't have). Supports that change Spirit cost are counted in the totals, not in each skill.</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PobSocketGroup } from '@ipc/types'
import GameTag from '@/web/ui/GameTag.vue'
import { addableSkills, costAt, fitOne, spiritSkills, spiritState, spiritTradeQuery, FIT_LEVEL, SPIRIT_COSTS } from './spirit-check'
import { openPoe2Query } from './gear-actions'

const props = defineProps<{ groups: PobSocketGroup[] | null, stats?: Record<string, number | undefined> }>()

const state = computed(() => spiritState(props.stats))
const skills = computed(() => spiritSkills(props.groups))
const addable = computed(() => addableSkills(skills.value))
const want = ref('')
const costOf = (n: string) => costAt(SPIRIT_COSTS[n] ?? 0)
const fit = computed(() => state.value && want.value ? fitOne(state.value, costOf(want.value), skills.value) : null)
const tradeError = ref('')
function buy (need: number) {
  tradeError.value = openPoe2Query(spiritTradeQuery(need)) ?? ''
}
</script>
