<template>
  <!-- Deathloom fork: poelab.com (today's labyrinth layouts) in the Orbhoarder
       window. Shown as-is in its own session, ads included; nothing is read
       from or copied off the page. Links to other sites open in your browser. -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800">
    <div class="flex items-center gap-x-1 px-2 py-1 border-b border-gray-700 shrink-0 text-sm">
      <site-nav-buttons :view="view" :can-back="canBack" :can-forward="canForward" />
      <button class="px-2 rounded hover:bg-gray-700" title="poelab.com home (today's layouts)" aria-label="poelab.com home" @click="go(HOME)"><i class="fas fa-home" /></button>
      <div class="flex-1 min-w-0 truncate px-2 text-gray-400" :title="url">{{ shortUrl }}</div>
      <i v-if="loading" class="fas fa-circle-notch fa-spin text-gray-500" />
      <button class="px-2 rounded hover:bg-gray-700" title="Open this page in your browser" aria-label="Open this page in your browser" @click="openExternal"><i class="fas fa-external-link-alt" /></button>
    </div>
    <!-- Deathloom fork (idea 6): your own run checklist; nothing is read from the page.
         A new run starts when Client.txt says you entered Aspirants' Plaza. -->
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1 border-b border-gray-700 shrink-0 text-sm">
      <GameTag game="poe1" only />
      <span class="text-gray-500"><i class="fas fa-dungeon mr-1" />This run</span>
      <label v-for="(k, i) of IZARO" :key="k" class="flex items-center gap-1 cursor-pointer">
        <input type="checkbox" :checked="run.izaro[i]" @change="setIzaro(i, ($event.target as HTMLInputElement).checked)" />
        <span :class="run.izaro[i] ? 'text-gray-500 line-through' : 'text-gray-300'">{{ k }}</span>
      </label>
      <label class="flex items-center gap-1 cursor-pointer">
        <input type="checkbox" v-model="run.key" @change="saveRun" />
        <span :class="run.key ? 'text-gray-500 line-through' : 'text-gray-300'">Treasure key</span>
      </label>
      <span class="flex items-center gap-1 text-gray-300">Darkshrines
        <button class="px-1 rounded hover:bg-gray-700" title="One less" aria-label="One Darkshrine less" @click="shrine(-1)">−</button>{{ run.shrines }}<button class="px-1 rounded hover:bg-gray-700" title="One more" aria-label="One Darkshrine more" @click="shrine(1)">+</button>
      </span>
      <span v-if="run.start" class="text-gray-400" :title="'Started ' + new Date(run.start).toLocaleTimeString()">
        <i class="fas fa-stopwatch mr-1" />{{ elapsed }}</span>
      <button class="ui-btn ui-btn-quiet ml-auto" title="Clear the checklist (also happens when you enter Aspirants' Plaza)" @click="resetRun(false)">Reset</button>
    </div>
    <!-- Deathloom fork: the trial checklist and the next lab's ascendancy notables
         (same as Levelling guide → Labyrinth) belong with the lab layouts too -->
    <LabHelper class="mx-1 mt-1 shrink-0 text-sm" :char-name="char?.name ?? ''" :progress="progress" :plan="currentPlan" />
    <div class="px-3 py-0.5 text-xs text-gray-500 bg-gray-900 shrink-0">
      poelab.com as-is (community site, not part of Orbhoarder). Links to other sites open in your browser.
    </div>
    <webview ref="webviewEl" class="flex-1 min-h-0" :partition="PARTITION" :src="HOME" allowpopups />
  </div>
</template>

<script setup lang="ts">
import GameTag from '../ui/GameTag.vue'
import { useNow } from '@/web/ui/use-now'
import { computed, onUnmounted, ref } from 'vue'
import { Host } from '@/web/background/IPC'
import { parseLogLine } from '@/web/companion/game-log'
import { useSiteView } from './site-view'
import SiteNavButtons from './SiteNavButtons.vue'
import LabHelper from '../companion/LabHelper.vue'
import { CHAR_LEVELS_KEY, currentChar, loadCharLevels, progressOf, type CharLevels } from '../companion/char-level'
import { gameKey } from '@/web/game-storage'
import { currentPlan } from '../pob/plan-store'

// must match main/src/windowing/trade-tab.ts (main refuses any other partition)
const PARTITION = 'persist:loot-goblin-poelab'
const HOME = 'https://www.poelab.com/'

// ---- lab run checklist (stored per window in localStorage) ----------------
const IZARO = ['Izaro 1', 'Izaro 2', 'Izaro 3']
const RUN_KEY = 'deathloom.lab-run.v1'
interface LabRun { izaro: boolean[], key: boolean, shrines: number, start: number | null, end: number | null }
const emptyRun = (start: number | null = null): LabRun => ({ izaro: [false, false, false], key: false, shrines: 0, start, end: null })
function loadRun (): LabRun {
  try {
    const r = JSON.parse(localStorage.getItem(RUN_KEY) || 'null') as LabRun | null
    if (r && Array.isArray(r.izaro)) return { ...emptyRun(), ...r, izaro: [0, 1, 2].map(i => Boolean(r.izaro[i])) }
  } catch {}
  return emptyRun()
}
const run = ref<LabRun>(loadRun())
function saveRun () { try { localStorage.setItem(RUN_KEY, JSON.stringify(run.value)) } catch {} }
function resetRun (started: boolean) { run.value = emptyRun(started ? Date.now() : null); saveRun() }
function setIzaro (i: number, on: boolean) {
  run.value.izaro[i] = on
  // the last Izaro ends the run: the timer stops
  run.value.end = run.value.izaro[2] ? (run.value.end ?? Date.now()) : null
  saveRun()
}
function shrine (d: number) { run.value.shrines = Math.max(0, Math.min(20, run.value.shrines + d)); saveRun() }
// (only while the window is shown; the time is worked out from the start, F4)
const now = useNow(1000)
const elapsed = computed(() => {
  const r = run.value
  if (!r.start) return ''
  const s = Math.max(0, Math.floor(((r.end ?? now.value) - r.start) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${r.end ? ' (done)' : ''}`
})
const logListener = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  for (const line of e.lines) {
    const ev = parseLogLine(line)
    if (ev?.type === 'zone' && ev.name === "Aspirants' Plaza") resetRun(true)
  }
})
// character and level from the game log, for the trial checklist (like LevelsPanel.vue)
const levels = ref<CharLevels>(loadCharLevels())
const char = computed(() => currentChar(levels.value))
const progress = computed(() => progressOf(levels.value, char.value?.name))
const onStorage = (e: StorageEvent) => {
  if (e.key === RUN_KEY) run.value = loadRun()
  if (e.key === gameKey(CHAR_LEVELS_KEY)) levels.value = loadCharLevels()
}
window.addEventListener('storage', onStorage)
onUnmounted(() => { logListener.abort(); window.removeEventListener('storage', onStorage) })

const { webviewEl, view, url, loading, canBack, canForward, go, openExternal } = useSiteView(HOME)
const shortUrl = computed(() => url.value.replace(/^https:\/\/(www\.)?/, ''))

</script>
