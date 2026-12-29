<template>
  <!-- Deathloom fork (100 ideas #52, #55, #63): Dashboard panel for new players. The next
       step, Start here, lessons and tours done, and (Learning mode) the lesson of the day. -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm p-2 space-y-2">
    <div class="flex items-center gap-2"><span class="lg-head">Learn</span><GameTag :game="game" /></div>
    <div class="rounded bg-accent/10 ring-1 ring-accent/40 px-2 py-1">
      <div class="text-gray-100"><i class="fas fa-compass text-accent mr-1" />Next: {{ next.label }}</div>
      <div class="text-gray-400 text-xs">{{ next.text }}</div>
      <button v-if="next.go" class="ui-btn ui-btn-quiet mt-1" @click="open(next.go)">Open<i class="fas fa-arrow-right ml-1" /></button>
    </div>
    <div v-for="b of bars" :key="b.label" class="cursor-pointer" :title="`Open ${b.label}`" @click="open(b.go)">
      <div class="flex text-xs"><span class="text-gray-300">{{ b.label }}</span><span class="ml-auto text-gray-500">{{ b.done }} of {{ b.total }}</span></div>
      <div class="h-1.5 rounded bg-gray-700 overflow-hidden"><div class="h-full bg-green-600" :style="{ width: `${b.total ? Math.round(b.done / b.total * 100) : 0}%` }" /></div>
    </div>
    <div v-if="learning.on && today" class="text-xs border-t border-gray-700 pt-1">
      <span class="text-gray-500">Lesson of the day:</span>
      <button class="text-blue-400 hover:underline ml-1" @click="open('learn/basics')">{{ today.title }}</button>
      <div class="text-gray-500">{{ today.sum }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { gameKey } from '../game-storage'
import { useNow } from '../ui/use-now'
import { openView, settingsPageRequest } from '../help/help-nav'
import { loadStartTicks, readStartFacts } from './learn-facts'
import { startSteps, stepStates } from './start-here'
import { guidesFor, useLearnData } from './learn-store'
import { GUIDES_READ_KEY } from './guides'
import { learningState } from './learning-store'
import { LESSONS_READ_KEY, parseRead } from './lessons'
import { lessonOfDay, localDay, whatNext } from './next-step'
import { toursDone } from './tour-store'
import { tourList } from './tours'

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const)
const learning = learningState
const now = useNow(30_000)
const data = computed(() => useLearnData(game.value).value)
const states = computed(() => stepStates(startSteps(game.value), readStartFacts(now.value), loadStartTicks()))
const read = computed(() => now.value >= 0 ? parseRead(localStorage.getItem(gameKey(LESSONS_READ_KEY))) : new Set<string>())
const lessons = computed(() => data.value?.lessons ?? [])
// new-player guides (29 Dec 2026): after Start here, the next unread guide
const guides = computed(() => guidesFor(data.value))
const guidesRead = computed(() => now.value >= 0 ? parseRead(localStorage.getItem(gameKey(GUIDES_READ_KEY))) : new Set<string>())
const next = computed(() => whatNext(states.value, lessons.value, read.value, guides.value, guidesRead.value))
const today = computed(() => lessonOfDay(lessons.value, read.value, localDay(now.value)))
const bars = computed(() => {
  const tours = tourList(game.value, { priceKey: '', overlayKey: '' })
  const done = now.value >= 0 ? toursDone() : new Set<string>()
  return [
    { label: 'Start here', done: states.value.filter(s => s.done).length, total: states.value.length, go: 'learn/start' },
    { label: 'Tips and guides', done: guides.value.filter(g => guidesRead.value.has(g.id)).length, total: guides.value.length, go: 'learn/tips' },
    { label: 'Game basics', done: lessons.value.filter(l => read.value.has(l.id)).length, total: lessons.value.length, go: 'learn/basics' },
    { label: 'Tours', done: tours.filter(t => done.has(t.id)).length, total: tours.length, go: 'learn/tours' }
  ]
})
function open (go: string) {
  if (go.startsWith('settings/')) { settingsPageRequest.value = go.slice('settings/'.length); openView('settings'); return }
  openView(go)
}
</script>
