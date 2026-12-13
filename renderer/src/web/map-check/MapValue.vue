<template>
  <!-- Deathloom fork (W7): map / waystone value for your farming goal -->
  <div class="mx-2 px-2 py-1 rounded bg-gray-900 text-sm">
    <!-- Deathloom fork: one worth-running score (reward vs danger for your build); hover for why -->
    <div class="flex items-center gap-2 mb-1 cursor-help" :title="worth.reasons.join('\n')">
      <span class="px-1.5 rounded font-bold tabular-nums" :class="worthClass.badge">{{ worth.score }}</span>
      <span class="font-semibold" :class="worthClass.text">{{ worth.label }}</span>
      <span class="ml-auto text-xs text-gray-500">worth running <i class="fas fa-info-circle" /></span>
    </div>
    <!-- backlog #24: what this map should earn you, from your own Farming log -->
    <div v-if="profit" class="flex items-baseline gap-1 flex-wrap mb-1 cursor-help" :title="profitTitle">
      <span class="text-gray-400">Your log:</span>
      <span class="font-semibold tabular-nums" :class="profit.perHour < 0 ? 'text-red-400' : 'text-yellow-300'">{{ fmt(profit.perHour) }}/h</span>
      <span class="text-gray-300 tabular-nums">{{ fmt(profit.perMap) }} a map, {{ Math.round(profit.minutesPerMap) }} min</span>
      <span class="ml-auto text-xs text-gray-500">{{ profitBasis }}</span>
    </div>
    <div class="flex items-center gap-1 flex-wrap">
      <span class="text-gray-400">Farming</span>
      <button v-for="g of goals" :key="g.id" class="px-1.5 rounded"
        :class="g.id === goal.id ? 'bg-gray-700 text-gray-100' : 'text-gray-500 hover:text-gray-300'"
        @click="pickGoal(g.id)">{{ g.label }}</button>
      <span class="ml-auto" :class="verdictClass" :title="`Weighted total of the numbers ${goal.label} cares about: ${score.score}`">
        {{ verdictText }}
      </span>
    </div>
    <div class="flex flex-wrap gap-1 mt-1">
      <div v-for="tile of tiles" :key="tile.key"
        class="px-1.5 rounded leading-tight text-center"
        :class="tile.missing ? 'bg-gray-800 text-gray-600' : tile.wanted ? 'bg-gray-700 text-gray-100' : 'bg-gray-800 text-gray-400'"
        :title="tile.missing ? `This map has no ${tile.label}: ${goal.label} would like some` : ''">
        <div class="text-xs">{{ tile.label }}</div>
        <div>{{ tile.key === 'revives' ? tile.value : (tile.missing ? '+0%' : `+${tile.value}%`) }}</div>
      </div>
    </div>
    <div v-for="r of rewards" :key="r" class="mt-1 text-yellow-200"><i class="fas fa-gift mr-1" />{{ r }}</div>
    <div v-if="price" class="mt-1 flex items-center gap-1 text-gray-300">
      <span class="text-gray-400">{{ priceLabel }}</span>
      <span class="font-semibold">{{ price.text }}</span>
      <button class="ml-auto text-gray-500 hover:text-gray-300" title="Open on poe.ninja" aria-label="Open on poe.ninja" @click="openNinja"><i class="fas fa-external-link-alt" /></button>
    </div>
    <div v-else-if="game === 'poe1' && item" class="mt-1 text-gray-500 text-xs">No poe.ninja price for this map yet.</div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { ItemRarity, type ParsedItem } from '@/parser'
import { usePoeninja, displayRounding } from '@/web/background/Prices'
import { getDetailsId } from '@/web/price-check/trends/getDetailsId'
import { gameKey } from '@/web/game-storage'
import { FARM_RUNS_KEY, FARM_STRATEGY_KEY, loadFarmRuns, loadSetups, loadStrategy, mergeRuns, runsFromSession } from '@/web/market-history/market-tools'
import { PLAY_SESSION_KEY, loadMapCost, loadPlaySession } from '@/web/companion/play-session'
import { useLeagues } from '@/web/background/Leagues'
import { mapNameOf, predictMapProfit } from './map-profit'
import { FARM_GOALS, mapNumbers, goalTiles, goalScore, rewardLines, worthRunning, type MapGame, type MapDanger } from './map-value'

const props = defineProps<{
  rawText: string
  game: MapGame
  // PoE1 only: the parsed map, for its poe.ninja price
  item?: ParsedItem | null
  // danger for the active build (omitted: not checked here, e.g. the price check)
  danger?: MapDanger | null
}>()

const goals = computed(() => FARM_GOALS[props.game])
const GOAL_KEY = 'deathloom.map-goal.v1'
function readGoal (): string {
  try { return localStorage.getItem(gameKey(GOAL_KEY, props.game)) ?? '' } catch { return '' }
}
const goalId = ref(readGoal())
watch(() => props.game, () => { goalId.value = readGoal() })
const goal = computed(() => goals.value.find(g => g.id === goalId.value) ?? goals.value[0])
function pickGoal (id: string) {
  goalId.value = id
  try { localStorage.setItem(gameKey(GOAL_KEY, props.game), id) } catch {}
}

const numbers = computed(() => mapNumbers(props.rawText))
const tiles = computed(() => goalTiles(numbers.value, goal.value))
const score = computed(() => goalScore(numbers.value, goal.value))
const verdictText = computed(() => score.value.verdict === 'great'
  ? `Great for ${goal.value.label}`
  : score.value.verdict === 'good' ? `Good for ${goal.value.label}` : `Low for ${goal.value.label}`)
const verdictClass = computed(() => score.value.verdict === 'great'
  ? 'text-green-400'
  : score.value.verdict === 'good' ? 'text-yellow-300' : 'text-gray-500')
const rewards = computed(() => rewardLines(props.rawText))
const worth = computed(() => worthRunning(numbers.value, goal.value, props.danger, rewards.value))
const worthClass = computed(() => ({
  run: { badge: 'bg-green-700 text-green-50', text: 'text-green-400' },
  care: { badge: 'bg-yellow-700 text-yellow-50', text: 'text-yellow-300' },
  low: { badge: 'bg-gray-700 text-gray-200', text: 'text-gray-400' },
  skip: { badge: 'bg-red-700 text-red-50', text: 'text-red-400' }
})[worth.value.verdict])

// backlog #24: your Farming log's profit for this map (or your strategy / recent maps)
// the Farming log as the Farming panel counts it: saved runs plus this session's
// maps, this league only; read again when they change in another window
const leagues = useLeagues()
const logTick = ref(0)
const onLog = (e: StorageEvent) => {
  if (e.key == null || [FARM_RUNS_KEY, FARM_STRATEGY_KEY, PLAY_SESSION_KEY].some(k => e.key!.startsWith(k))) logTick.value++
}
window.addEventListener('storage', onLog)
onUnmounted(() => { window.removeEventListener('storage', onLog) })
const profit = computed(() => {
  if (logTick.value < 0) return null // read again when the log changes
  const league = leagues.selectedId.value ?? undefined
  const runs = mergeRuns(loadFarmRuns(), runsFromSession(loadPlaySession().maps, loadMapCost(), league, loadSetups()))
  const name = props.game === 'poe1' ? mapNameOf(props.item?.info.refName, props.rawText, props.item?.rarity === ItemRarity.Unique) : null
  return predictMapProfit(runs, name, loadStrategy(), Date.now(), league)
})
const unit = computed(() => props.game === 'poe2' ? ' ex' : 'c')
function fmt (v: number): string {
  const a = Math.abs(v)
  return `${a >= 100 ? Math.round(v) : +v.toFixed(1)}${unit.value}`
}
const profitBasis = computed(() => {
  const p = profit.value
  if (!p) return ''
  const runs = `${p.maps} run${p.maps === 1 ? '' : 's'}`
  return p.basis === 'map' ? `${runs} of ${p.label}` : p.basis === 'strategy' ? `${runs} of "${p.label}"` : `${runs}, last 14 days`
})
const profitTitle = computed(() => {
  const p = profit.value
  if (!p) return ''
  const from = p.basis === 'map'
    ? `your last ${p.maps} runs of ${p.label} (30 days)`
    : p.basis === 'strategy' ? `your last ${p.maps} maps with the farming strategy "${p.label}" (30 days${props.game === 'poe1' ? '; fewer than 3 runs of this map' : ''})` : `your ${p.maps} maps of the last 14 days`
  return `Profit (loot minus setup cost) from ${from}, as added in This session. A guess from your own history: this map's mods aren't counted in.`
})

// PoE1: poe.ninja price of this map (unique maps by name, others as the base map
// of that tier: rolls don't change poe.ninja's map price). PoE2 has no waystone list.
const ninja = usePoeninja()
const detailsId = computed(() => (props.game === 'poe1' && props.item) ? getDetailsId(props.item) : null)
const priceLabel = computed(() => props.item?.rarity === ItemRarity.Unique ? 'poe.ninja:' : 'Base map at poe.ninja:')
watch(detailsId, (id) => { if (id) ninja.queuePricesFetch() }, { immediate: true })
const price = computed(() => {
  if (ninja.dbVersion.value < 0) return null // recompute when new prices arrive
  const id = detailsId.value
  const found = id ? ninja.findPriceByQuery(id) : null
  if (!found) return null
  const v = ninja.autoCurrency(found.chaos)
  return {
    text: `${displayRounding(v.min)} ${v.currency === 'div' ? 'div' : 'c'}`,
    url: found.url
  }
})
function openNinja () {
  if (price.value) window.open(price.value.url)
}
</script>
