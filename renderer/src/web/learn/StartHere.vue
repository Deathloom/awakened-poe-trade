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
      <!-- 100 ideas #52: the next step, in one line -->
      <div class="rounded bg-accent/10 ring-1 ring-accent/40 px-2 py-1.5 flex items-center gap-2">
        <i class="fas fa-compass text-accent" />
        <div class="min-w-0 flex-1"><span class="text-gray-100">Next: {{ next.label }}</span> <span class="text-gray-400 text-xs">{{ next.text }}</span></div>
        <button v-if="next.go" class="ui-btn ui-btn-quiet shrink-0" @click="open(next.go)">Open<i class="fas fa-arrow-right ml-1" /></button>
      </div>
      <div v-if="charName" class="text-gray-500 text-xs">Ticks for {{ charName }} (each character keeps its own list).</div>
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
      <div class="text-gray-500 text-xs">Kept on this PC, one list per game and character. The Using Orbhoarder tab explains every tool.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { gameKey } from '../game-storage'
import { useNow } from '../ui/use-now'
import { openView, settingsPageRequest } from '../help/help-nav'
import { currentCharName, loadStartTicks, readStartFacts, startTicksKey } from './learn-facts'
import { useLearnData } from './learn-store'
import { LESSONS_READ_KEY, parseRead } from './lessons'
import { whatNext } from './next-step'
import { startSteps, stepStates, parseTicks, toggleTick, progressText, type StartFacts } from './start-here'

const poe2 = computed(() => AppConfig().game === 'poe2')
const now = useNow(30_000)
// 100 ideas #60: one list per character (a new character starts from the game's old list)
const ticks = ref(loadStartTicks())
const charName = ref(currentCharName())
const onStorage = (e: StorageEvent) => { if (e.key === startTicksKey()) ticks.value = parseTicks(e.newValue) }
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener('storage', onStorage) })

// what Orbhoarder can see (read again every 30 s while this page is open)
const facts = computed<StartFacts>(() => readStartFacts(now.value))
const states = computed(() => stepStates(startSteps(poe2.value ? 'poe2' : 'poe1'), facts.value, ticks.value))
const done = computed(() => states.value.filter(s => s.done).length)

function tick (id: string) {
  ticks.value = toggleTick(ticks.value, id)
  try { localStorage.setItem(startTicksKey(), JSON.stringify(ticks.value)) } catch {}
}
// another character played: its own list
watch(now, () => {
  const c = currentCharName()
  if (c !== charName.value) { charName.value = c; ticks.value = loadStartTicks() }
})
// 100 ideas #52: what to do next
const lessonsData = computed(() => useLearnData(poe2.value ? 'poe2' : 'poe1').value)
const readLessons = computed(() => now.value >= 0 ? parseRead(localStorage.getItem(gameKey(LESSONS_READ_KEY))) : new Set<string>())
const next = computed(() => whatNext(states.value, lessonsData.value?.lessons ?? [], readLessons.value))
function open (go: string) {
  if (go.startsWith('settings/')) { settingsPageRequest.value = go.slice('settings/'.length); openView('settings'); return }
  openView(go)
}
</script>
