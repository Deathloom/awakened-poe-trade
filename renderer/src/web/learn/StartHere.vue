<template>
  <!-- Deathloom fork (new-player mode, first cut, 22 Dec 2026): Learn → Start here -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
    <div class="max-w-3xl p-3 space-y-2">
      <div class="flex items-center gap-2">
        <span class="lg-head">Start here</span>
        <GameTag :game="poe2 ? 'poe2' : 'poe1'" />
        <span class="text-gray-400 text-xs">{{ progressText(states) }}</span>
        <div class="ml-auto h-1.5 w-40 rounded bg-gray-700 overflow-hidden" role="progressbar" :aria-valuenow="done" :aria-valuemax="states.length" aria-label="Start here progress">
          <div class="h-full bg-green-600" :style="{ width: `${Math.round(done / states.length * 100)}%` }" />
        </div>
      </div>
      <div class="text-gray-400">New to {{ poe2 ? 'Path of Exile 2' : 'Path of Exile' }}? These steps take you from your first character to your first trade. Steps with <i class="fas fa-magic text-xs" /> tick by themselves from the game log; tick the others yourself.</div>
      <div v-for="(s, i) of states" :key="s.id" class="rounded bg-gray-900 px-2 py-1.5 flex items-start gap-x-2" :class="{ 'opacity-70': s.done }">
        <button class="ui-tick shrink-0 mt-0.5" :class="{ on: s.done }" :disabled="s.byGame"
          :title="s.byGame ? 'Ticked by itself from what Orbhoarder saw' : s.done ? 'Done (click to undo)' : 'Tick when done'"
          :aria-label="`${s.label}: ${s.done ? 'done' : 'not done'}`" @click="tick(s.id)" />
        <div class="min-w-0 flex-1">
          <div class="flex items-baseline gap-x-2">
            <span class="text-gray-500 tabular-nums w-5 text-right shrink-0">{{ i + 1 }}</span>
            <span :class="s.done ? 'text-gray-400 line-through' : 'text-gray-100'">{{ s.label }}</span>
            <i v-if="s.auto" class="fas fa-magic text-xs text-gray-600" title="Ticks by itself" />
            <button v-if="s.go" class="ui-btn ui-btn-quiet ml-auto shrink-0" @click="open(s.go)">Open<i class="fas fa-arrow-right ml-1" /></button>
          </div>
          <div class="text-gray-400 text-xs pl-7">{{ s.how }}</div>
        </div>
      </div>
      <div class="text-gray-500 text-xs">Kept on this PC, one list per game. The Using Orbhoarder tab explains every tool.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { gameKey } from '../game-storage'
import { useNow } from '../ui/use-now'
import { openView, settingsPageRequest } from '../help/help-nav'
import { loadCharLevels, currentChar } from '../companion/char-level'
import { loadMemos } from '../price-check/trade/last-checked'
import { loadZoneDeaths, mapsVisited } from '../companion/zone-deaths'
import { loadPlaySession } from '../companion/play-session'
import { loadLedger } from '../companion/ledger'
import { startSteps, stepStates, parseTicks, toggleTick, progressText, START_TICKS_KEY, type StartFacts } from './start-here'

const poe2 = computed(() => AppConfig().game === 'poe2')
const now = useNow(30_000)
const ticks = ref(parseTicks(localStorage.getItem(gameKey(START_TICKS_KEY))))
const onStorage = (e: StorageEvent) => { if (e.key === gameKey(START_TICKS_KEY)) ticks.value = parseTicks(e.newValue) }
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener('storage', onStorage) })

function count (fn: () => number): number { try { return fn() } catch { return 0 } }
// what Orbhoarder can see (read again every 30 s while this page is open)
const facts = computed<StartFacts>(() => {
  const league = AppConfig().leagueId ?? ''
  return {
    // now: read again on each tick (30 s)
    at: now.value,
    league: Boolean(league),
    charLevel: count(() => currentChar(loadCharLevels())?.level ?? 0),
    priceChecks: count(() => Object.keys(loadMemos()).length),
    maps: count(() => mapsVisited(loadZoneDeaths(), league).length + (loadPlaySession().maps?.length ?? 0)),
    trades: count(() => loadLedger().length)
  }
})
const states = computed(() => stepStates(startSteps(poe2.value ? 'poe2' : 'poe1'), facts.value, ticks.value))
const done = computed(() => states.value.filter(s => s.done).length)

function tick (id: string) {
  ticks.value = toggleTick(ticks.value, id)
  try { localStorage.setItem(gameKey(START_TICKS_KEY), JSON.stringify(ticks.value)) } catch {}
}
function open (go: string) {
  if (go.startsWith('settings/')) { settingsPageRequest.value = go.slice('settings/'.length); openView('settings'); return }
  openView(go)
}
</script>
