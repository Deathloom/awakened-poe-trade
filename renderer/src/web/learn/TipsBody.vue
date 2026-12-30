<template>
  <!-- Deathloom fork (new-player guides, 29 Dec 2026): Learn → Tips and guides. Practical
       guides per game in our own words (what to do at each stage, common mistakes, how
       Orbhoarder helps), grouped by stage. -->
  <div class="h-full min-h-0 flex rounded bg-gray-800 text-sm">
    <div class="w-60 shrink-0 border-r border-gray-700 overflow-y-auto p-2">
      <div class="flex items-center gap-2 px-1 pb-1">
        <span class="text-gray-400">{{ readCount }} of {{ guides.length }} read</span>
        <GameTag :game="game" />
      </div>
      <input v-model="q" type="search" class="w-full mb-1 px-2 py-0.5 rounded bg-gray-900 border border-gray-700 text-xs" placeholder="Search the guides" aria-label="Search the guides">
      <!-- 30 Dec 2026: headings read as section labels (small, bold, spaced, a line above, a
           count, fold on a click), guides as indented items with a page or tick mark -->
      <div v-for="(s, si) of groups" :key="s.id" :class="si ? 'mt-2 pt-2 border-t border-gray-700' : 'mt-1'">
        <button class="w-full flex items-center gap-x-1.5 px-1 pb-1 text-[11px] font-bold uppercase tracking-widest text-gray-500"
          :aria-expanded="isOpen(s)" @click="toggle(s.id)">
          <i class="fas text-[9px] w-2.5" :class="isOpen(s) ? 'fa-chevron-down' : 'fa-chevron-right'" aria-hidden="true" />
          <span class="flex-1 text-left">{{ s.label }}</span>
          <span class="font-normal normal-case tracking-normal" :title="`${readIn(s)} of ${s.guides.length} read`">{{ readIn(s) }} of {{ s.guides.length }}</span>
        </button>
        <div v-if="isOpen(s)" class="pl-2">
          <button v-for="g of s.guides" :key="g.id" class="w-full text-left pl-2 pr-1 py-1 rounded-r border-l flex items-baseline gap-x-2"
            :class="g.id === cur?.id ? 'border-accent bg-gray-700 text-gray-100' : 'border-gray-700 text-gray-300 hover:bg-gray-700/60 hover:text-gray-100'"
            @click="pick(g.id)">
            <i class="fas text-xs shrink-0 w-3" :class="read.has(g.id) ? 'fa-check-circle text-green-500' : 'fa-file-alt text-gray-500'"
              :title="read.has(g.id) ? 'Read' : 'Not read yet'" aria-hidden="true" />
            <span class="flex-1">{{ g.title }}</span>
            <span class="sr-only">{{ read.has(g.id) ? '(read)' : '(not read)' }}</span>
          </button>
        </div>
      </div>
      <div v-if="q && !groups.length" class="px-2 text-xs text-gray-500">No guide has "{{ q }}". The Glossary may.</div>
    </div>
    <div class="flex-1 min-w-0 overflow-y-auto p-3">
      <div v-if="!data" class="text-gray-500">Loading…</div>
      <div v-else-if="!guides.length" class="text-gray-500">No guides for this game yet. They arrive with the next data refresh.</div>
      <div v-else-if="cur" class="max-w-2xl space-y-2">
        <div v-if="stale" class="rounded bg-yellow-900/40 text-yellow-200 px-2 py-1 text-xs"><i class="fas fa-exclamation-triangle mr-1" />
          A newer patch is out ({{ newestTitle }}); these guides were checked for {{ data.checked }} and may be out of date in places.</div>
        <div class="text-lg text-gray-100 font-semibold">{{ cur.title }}</div>
        <div class="text-gray-400">{{ cur.sum }}</div>
        <div v-if="stepNames.length" class="text-xs text-gray-500"><i class="fas fa-flag-checkered mr-1" />Goes with Start here: {{ stepNames.join(', ') }}</div>
        <div v-for="(p, i) of cur.parts" :key="i">
          <div v-if="p.h" class="text-gray-100 font-semibold mt-2">{{ p.h }}</div>
          <p v-if="p.p" class="text-gray-300"><LearnText :text="p.p" /></p>
          <ul v-if="p.tips" class="mt-1 space-y-1">
            <li v-for="(t, j) of p.tips" :key="j" class="flex gap-x-2 text-gray-300">
              <i class="fas fa-lightbulb text-accent text-xs mt-1 shrink-0" aria-hidden="true" /><span><LearnText :text="t" /></span>
            </li>
          </ul>
        </div>
        <div v-if="cur.helps?.length" class="flex flex-wrap items-center gap-2 pt-2">
          <span class="text-gray-400">Where Orbhoarder helps:</span>
          <button v-for="h of cur.helps" :key="h.go" class="px-2 py-0.5 rounded bg-gray-700 hover:bg-gray-600 text-gray-100" @click="open(h.go)">{{ h.label }}</button>
        </div>
        <div class="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-700">
          <label class="flex items-center gap-x-1 text-gray-400 cursor-pointer">
            <input type="checkbox" :checked="read.has(cur.id)" @change="setRead(cur.id, ($event.target as HTMLInputElement).checked)"> Read
          </label>
          <button class="text-gray-400 hover:text-gray-200 text-xs" @click="open('learn/start')"><i class="fas fa-flag-checkered mr-1" />Back to Start here</button>
          <span class="flex items-center gap-1 text-xs text-gray-500" title="Was this guide useful? Kept on this PC only (Settings → Your data → Tab use)">
            <button :class="guideVotes[cur.id] === 1 ? 'text-green-400' : 'hover:text-gray-200'" aria-label="This guide helped" @click="voteGuide(votesKey, cur.id, 1)"><i class="fas fa-thumbs-up" /></button>
            <button :class="guideVotes[cur.id] === -1 ? 'text-red-400' : 'hover:text-gray-200'" aria-label="This guide needs work" @click="voteGuide(votesKey, cur.id, -1)"><i class="fas fa-thumbs-down" /></button>
          </span>
          <button class="text-gray-400 hover:text-gray-200 text-xs" title="Copy this guide as short text to paste in Discord or a chat" @click="copy(guideShareText(cur, game), cur.id)">
            <i class="fas fa-copy mr-1" />{{ copiedKey === cur.id ? 'Copied' : 'Copy to share' }}</button>
          <button v-if="next" class="ml-auto px-2 py-0.5 rounded bg-gray-700 hover:bg-gray-600 text-gray-100" @click="readAndNext">Next: {{ next.title }} <i class="fas fa-arrow-right text-xs" /></button>
          <span class="text-xs text-gray-500" :title="`Checked against ${game === 'poe2' ? 'Path of Exile 2' : 'Path of Exile'} ${data.checked}`">checked for {{ data.checked }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { gameKey } from '@/web/game-storage'
import { openView, settingsPageRequest } from '../help/help-nav'
import { patchNotes } from '../patch-notes/patch-notes-store'
import LearnText from './LearnText.vue'
import { guideOpen, guidesFor, useLearnData } from './learn-store'
import { GUIDES_READ_KEY, guidesByStage, searchGuides, guideShareText } from './guides'
import { useCopyFeedback } from '@/web/pob/market'
import { GUIDE_VOTES_KEY } from '../usage/usage-stats'
import { guideVotes, loadGuideVotes, voteGuide } from '../usage/usage-track'
import { markRead, mayBeStale, parseRead } from './lessons'
import { startSteps } from './start-here'

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const)
const { copiedKey, copy } = useCopyFeedback()
const votesKey = computed(() => gameKey(GUIDE_VOTES_KEY))
watch(votesKey, (k) => { loadGuideVotes(k) }, { immediate: true })
const data = computed(() => useLearnData(game.value).value)
const guides = computed(() => guidesFor(data.value))
const readKey = computed(() => gameKey(GUIDES_READ_KEY))
const read = ref(parseRead(localStorage.getItem(readKey.value)))
const curId = ref<string | null>(null)
const q = ref('')
// Start here's "Read the guide" (this page may already be open)
watch(guideOpen, id => { if (id) { curId.value = id; q.value = ''; guideOpen.value = null } }, { immediate: true })
const ordered = computed(() => guidesByStage(guides.value).flatMap(s => s.guides))
const cur = computed(() => ordered.value.find(g => g.id === curId.value) ??
  ordered.value.find(g => !read.value.has(g.id)) ?? ordered.value[0])
const next = computed(() => {
  const i = ordered.value.findIndex(g => g.id === cur.value?.id)
  return i >= 0 ? ordered.value[i + 1] : undefined
})
const groups = computed(() => guidesByStage(searchGuides(guides.value, q.value)))
const readCount = computed(() => guides.value.filter(g => read.value.has(g.id)).length)
const stepNames = computed(() => {
  const ids = cur.value?.steps ?? []
  return startSteps(game.value).filter(s => ids.includes(s.id)).map(s => s.label)
})
const newestTitle = computed(() => patchNotes.value.known?.title)
const stale = computed(() => data.value ? mayBeStale(data.value.checked, newestTitle.value) : false)

// folded headings, per game, for this session; a search shows every match
const folded = ref(new Set<string>())
watch(game, () => { folded.value = new Set() })
function isOpen (s: { id: string, guides: Array<{ id: string }> }) {
  return !!q.value || !folded.value.has(s.id)
}
function toggle (id: string) {
  const f = new Set(folded.value)
  if (f.has(id)) f.delete(id); else f.add(id)
  folded.value = f
}
function readIn (s: { guides: Array<{ id: string }> }) { return s.guides.filter(g => read.value.has(g.id)).length }

function pick (id: string) { curId.value = id; guideOpen.value = null }
function setRead (id: string, on: boolean) {
  const list = markRead(read.value, id, on)
  try { localStorage.setItem(readKey.value, JSON.stringify(list)) } catch {}
  read.value = new Set(list)
}
function readAndNext () {
  if (cur.value) setRead(cur.value.id, true)
  if (next.value) pick(next.value.id)
}
function open (go: string) {
  if (go.startsWith('settings/')) { settingsPageRequest.value = go.slice('settings/'.length); openView('settings'); return }
  openView(go)
}
</script>
