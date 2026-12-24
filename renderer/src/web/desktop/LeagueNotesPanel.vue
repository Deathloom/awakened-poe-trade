<template>
  <!-- Deathloom fork (100 ideas #85): your own notes for this league (and game) -->
  <div class="h-full min-h-0 flex flex-col p-1 text-sm">
    <div class="flex items-baseline gap-2 px-1 pb-1 text-xs">
      <span class="text-gray-400 truncate min-w-0">{{ leagueLabel }}</span>
      <span class="ml-auto text-gray-500" :class="{ 'text-yellow-400': text.length >= MAX_NOTE }">{{ savedText }}</span>
    </div>
    <textarea v-model="text" class="flex-1 min-h-[4rem] w-full resize-none rounded bg-gray-900 border border-gray-700 p-1.5 text-gray-200"
      :maxlength="MAX_NOTE" placeholder="Your notes for this league: plans, what to farm, trades to make…" aria-label="League notes" spellcheck="true" @input="queueSave" @blur="saveNow" />
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { gameKey } from '../game-storage'
import { LEAGUE_NOTES_KEY, MAX_NOTE, parseLeagueNotes, setLeagueNote } from './league-notes'

const league = computed(() => AppConfig().leagueId ?? '')
const leagueLabel = computed(() => `${AppConfig().game === 'poe2' ? 'PoE2' : 'PoE1'} · ${league.value || 'no league picked'}`)
const key = () => gameKey(LEAGUE_NOTES_KEY)
const read = () => parseLeagueNotes(localStorage.getItem(key()))[(league.value || 'No league')]?.text ?? ''
const text = ref(read())
const savedAt = ref(0)
let timer: ReturnType<typeof setTimeout> | null = null
function saveNow () {
  if (timer) { clearTimeout(timer); timer = null }
  try {
    const now = Date.now()
    localStorage.setItem(key(), JSON.stringify(setLeagueNote(parseLeagueNotes(localStorage.getItem(key())), league.value, text.value, now)))
    savedAt.value = now
  } catch {}
}
function queueSave () {
  if (timer) clearTimeout(timer)
  timer = setTimeout(saveNow, 800)
}
const savedText = computed(() => text.value.length >= MAX_NOTE ? `Full (${MAX_NOTE} characters)` : savedAt.value ? 'Saved' : 'Saved as you type')
// another league or game, or the note changed in another window
watch(() => [league.value, AppConfig().game], () => { if (timer) saveNow(); text.value = read() })
const onStorage = (e: StorageEvent) => { if (e.key === key() && !timer) text.value = read() }
window.addEventListener('storage', onStorage)
onUnmounted(() => { if (timer) saveNow(); window.removeEventListener('storage', onStorage) })
</script>
