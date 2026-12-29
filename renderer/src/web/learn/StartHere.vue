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
      <!-- new-player guides (29 Dec 2026): how to do the next step, from its guide -->
      <div v-if="nextGuide" class="rounded bg-gray-900 px-2 py-1.5 text-xs">
        <div class="text-gray-300 mb-0.5"><i class="fas fa-lightbulb text-accent mr-1" />How to do it</div>
        <ul class="space-y-0.5">
          <li v-for="(t, j) of previewTips(nextGuide, 3)" :key="j" class="text-gray-400 pl-4"><LearnText :text="t" /></li>
        </ul>
        <button class="text-blue-400 hover:underline mt-1" @click="readGuide(nextGuide.id)">Read the full guide: {{ nextGuide.title }}<i class="fas fa-arrow-right ml-1 text-xs" /></button>
      </div>
      <div v-if="charName" class="text-gray-500 text-xs">Ticks for {{ charName }} (each character keeps its own list).</div>
      <div class="text-gray-400">New to {{ poe2 ? 'Path of Exile 2' : 'Path of Exile' }}? These steps take you from your first character to your first trade. Steps with <i class="fas fa-magic text-xs" /> tick by themselves from the game log; tick the others yourself.</div>
      <div v-for="(s, i) of rows" :key="s.id" class="rounded bg-gray-900 px-2 py-1.5 flex items-start gap-x-2" :class="{ 'opacity-70': s.done }">
        <button class="ui-tick shrink-0 mt-0.5" :class="{ on: s.done }" :disabled="s.byGame"
          :title="s.byGame ? 'Ticked by itself from what Orbhoarder saw' : s.done ? 'Done (click to undo)' : 'Tick when done'"
          :aria-label="`${s.label}: ${s.done ? 'done' : 'not done'}`" @click="tick(s.id)" />
        <div class="min-w-0 flex-1">
          <div class="flex items-baseline gap-x-2">
            <span class="text-gray-500 tabular-nums w-5 text-right shrink-0">{{ i + 1 }}</span>
            <span :class="s.done ? 'text-gray-400 line-through' : 'text-gray-100'">{{ s.label }}</span>
            <i v-if="s.auto" class="fas fa-magic text-xs text-gray-600" title="Ticks by itself" />
            <button v-if="s.guide" class="ui-btn ui-btn-quiet ml-auto shrink-0" :aria-expanded="isOpen(s.id)"
              :title="isOpen(s.id) ? 'Hide the tips' : 'Tips for this step'" @click="toggleTips(s.id)"><i class="fas fa-lightbulb mr-1" />Tips</button>
            <button v-if="s.go" class="ui-btn ui-btn-quiet shrink-0" :class="{ 'ml-auto': !s.guide }" @click="open(s.go)">Open<i class="fas fa-arrow-right ml-1" /></button>
          </div>
          <div class="text-gray-400 text-xs pl-7">{{ s.how }}</div>
          <div v-if="isOpen(s.id) && s.guide" class="pl-7 mt-1 text-xs">
            <ul class="space-y-0.5">
              <li v-for="(t, j) of previewTips(s.guide, 4)" :key="j" class="flex gap-x-1.5 text-gray-300">
                <i class="fas fa-lightbulb text-accent mt-0.5 shrink-0" aria-hidden="true" /><span><LearnText :text="t" /></span>
              </li>
            </ul>
            <button class="text-blue-400 hover:underline mt-0.5" @click="readGuide(s.guide.id)">Read the full guide: {{ s.guide.title }}<i class="fas fa-arrow-right ml-1" /></button>
          </div>
        </div>
      </div>
      <div class="text-gray-500 text-xs">Kept on this PC, one list per game and character. <button class="text-blue-400 hover:underline" @click="open('learn/tips')">Tips and guides</button> has every guide; the Using Orbhoarder tab explains every tool.</div>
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
import { guideOpen, guidesFor, useLearnData } from './learn-store'
import LearnText from './LearnText.vue'
import { GUIDES_READ_KEY, guideForStep, previewTips } from './guides'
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
const guides = computed(() => guidesFor(lessonsData.value))
const readLessons = computed(() => now.value >= 0 ? parseRead(localStorage.getItem(gameKey(LESSONS_READ_KEY))) : new Set<string>())
const readGuides = computed(() => now.value >= 0 ? parseRead(localStorage.getItem(gameKey(GUIDES_READ_KEY))) : new Set<string>())
const next = computed(() => whatNext(states.value, lessonsData.value?.lessons ?? [], readLessons.value, guides.value, readGuides.value))
// new-player guides (29 Dec 2026): each step's guide (Tips under a step); the next step's
// tips show at the top under Next
const guideFor = (id: string) => guideForStep(guides.value, id)
const rows = computed(() => states.value.map(s => ({ ...s, guide: guideFor(s.id) })))
const firstOpen = computed(() => states.value.find(s => !s.done)?.id)
const nextGuide = computed(() => firstOpen.value ? guideFor(firstOpen.value) : undefined)
const tipsOpen = ref<Record<string, boolean>>({})
const isOpen = (id: string) => tipsOpen.value[id] ?? false
function toggleTips (id: string) { tipsOpen.value = { ...tipsOpen.value, [id]: !isOpen(id) } }
function readGuide (id: string) { guideOpen.value = id; openView('learn/tips') }
function open (go: string) {
  if (go.startsWith('settings/')) { settingsPageRequest.value = go.slice('settings/'.length); openView('settings'); return }
  openView(go)
}
</script>
