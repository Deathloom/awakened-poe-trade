<template>
  <!-- Deathloom fork (new-player mode, 22 Dec 2026): Learn → Game basics. Twelve
       one-screen lessons per game in our own words, each ending with where Orbhoarder
       helps and a wiki link. Read ticks are per game. -->
  <div class="h-full min-h-0 flex rounded bg-gray-800 text-sm">
    <div class="w-56 shrink-0 border-r border-gray-700 overflow-y-auto p-2">
      <div class="flex items-center gap-2 px-1 pb-1">
        <span class="text-gray-400">{{ readCount }} of {{ lessons.length }} read</span>
        <GameTag :game="game" />
      </div>
      <!-- 100 ideas #58: search the lessons -->
      <input v-model="q" type="search" class="w-full mb-1 px-2 py-0.5 rounded bg-gray-900 border border-gray-700 text-xs" placeholder="Search the lessons" aria-label="Search the lessons">
      <button v-for="r of found" :key="r.lesson.id" class="w-full text-left px-2 py-1 rounded flex items-baseline gap-x-1.5"
        :class="r.lesson.id === cur?.id ? 'bg-gray-700 text-gray-100' : 'text-gray-300 hover:bg-gray-700/60'" @click="pick(r.lesson.id)">
        <span class="text-gray-500 w-4 text-right shrink-0">{{ lessons.indexOf(r.lesson) + 1 }}</span>
        <span class="flex-1">{{ r.lesson.title }}<span v-if="r.line" class="block text-xs text-gray-500">{{ r.line }}</span></span>
        <i v-if="read.has(r.lesson.id)" class="fas fa-check text-green-500 text-xs" title="Read" />
      </button>
      <div v-if="q && !found.length" class="px-2 text-xs text-gray-500">No lesson has "{{ q }}". The Glossary may.</div>
    </div>
    <div class="flex-1 min-w-0 overflow-y-auto p-3">
      <div v-if="!data" class="text-gray-500">Loading…</div>
      <div v-else-if="cur" class="max-w-2xl space-y-2">
        <div v-if="stale" class="rounded bg-yellow-900/40 text-yellow-200 px-2 py-1 text-xs"><i class="fas fa-exclamation-triangle mr-1" />
          A newer patch is out ({{ newestTitle }}); these lessons were checked for {{ data.checked }} and may be out of date in places.</div>
        <div class="text-lg text-gray-100 font-semibold">{{ cur.title }}</div>
        <div class="text-gray-400">{{ cur.sum }}</div>
        <div v-for="(p, i) of cur.parts" :key="i">
          <div v-if="p.h" class="text-gray-100 font-semibold mt-2">{{ p.h }}</div>
          <p class="text-gray-300"><LearnText :text="p.p" /></p>
        </div>
        <div v-if="cur.helps?.length" class="flex flex-wrap items-center gap-2 pt-2">
          <span class="text-gray-400">Where Orbhoarder helps:</span>
          <button v-for="h of cur.helps" :key="h.go" class="px-2 py-0.5 rounded bg-gray-700 hover:bg-gray-600 text-gray-100" @click="open(h.go)">{{ h.label }}</button>
        </div>
        <div class="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-700">
          <a v-if="cur.wiki" :href="wikiUrl(game, cur.wiki)" target="_blank" rel="noopener noreferrer" class="text-blue-400 hover:underline">Read more on the wiki<i class="fas fa-external-link-alt text-xs ml-1 text-gray-500" /></a>
          <label class="flex items-center gap-x-1 text-gray-400 cursor-pointer">
            <input type="checkbox" :checked="read.has(cur.id)" @change="setRead(cur.id, ($event.target as HTMLInputElement).checked)"> Read
          </label>
          <button v-if="next" class="ml-auto px-2 py-0.5 rounded bg-gray-700 hover:bg-gray-600 text-gray-100" @click="readAndNext">Next: {{ next.title }} <i class="fas fa-arrow-right text-xs" /></button>
          <span class="text-xs text-gray-500" :title="`Checked against ${game === 'poe2' ? 'Path of Exile 2' : 'Path of Exile'} ${data.checked}`">checked for {{ data.checked }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { gameKey } from '@/web/game-storage'
import { openView, settingsPageRequest } from '../help/help-nav'
import { patchNotes } from '../patch-notes/patch-notes-store'
import LearnText from './LearnText.vue'
import { useLearnData } from './learn-store'
import { LESSONS_READ_KEY, markRead, mayBeStale, parseRead, searchLessons, wikiUrl } from './lessons'

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const)
const data = computed(() => useLearnData(game.value).value)
const lessons = computed(() => data.value?.lessons ?? [])
const readKey = computed(() => gameKey(LESSONS_READ_KEY))
const read = ref(parseRead(localStorage.getItem(readKey.value)))
const curId = ref<string | null>(null)
const cur = computed(() => lessons.value.find(l => l.id === curId.value) ??
  lessons.value.find(l => !read.value.has(l.id)) ?? lessons.value[0])
const next = computed(() => {
  const i = lessons.value.findIndex(l => l.id === cur.value?.id)
  return i >= 0 ? lessons.value[i + 1] : undefined
})
const q = ref('')
const found = computed(() => searchLessons(lessons.value, q.value))
const readCount = computed(() => lessons.value.filter(l => read.value.has(l.id)).length)
const newestTitle = computed(() => patchNotes.value.known?.title)
const stale = computed(() => data.value ? mayBeStale(data.value.checked, newestTitle.value) : false)

function pick (id: string) { curId.value = id }
function setRead (id: string, on: boolean) {
  const list = markRead(read.value, id, on)
  localStorage.setItem(readKey.value, JSON.stringify(list))
  read.value = new Set(list)
}
function readAndNext () {
  if (cur.value) setRead(cur.value.id, true)
  if (next.value) curId.value = next.value.id
}
function open (go: string) {
  if (go.startsWith('settings/')) { settingsPageRequest.value = go.slice('settings/'.length); openView('settings'); return }
  openView(go)
}
</script>
