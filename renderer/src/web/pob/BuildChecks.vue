<template>
  <!-- Deathloom fork (100 ideas #32–#35, #37, #39, #42, #43, #45): build checks from
       Path of Building's own numbers for the active build. Rules of thumb. -->
  <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
    <div class="lg-head flex items-baseline"><i class="fas fa-stethoscope mr-1 text-gray-500" />
      <span>Build checks</span>
      <span v-if="line" class="ml-2 normal-case text-xs truncate min-w-0" :class="TONE_TEXT[line.tone]">{{ line.text }}</span>
    </div>
    <div v-if="!profile" class="text-xs text-gray-500">{{ notesState ? 'This build has no saved stats yet: open it in Path of Building and save it once.' : 'Reading the build file…' }}</div>
    <div v-for="c of checks" :key="c.id" class="flex items-baseline gap-x-2 text-xs py-px border-t border-gray-800 first:border-t-0">
      <i class="fas w-3 shrink-0" :class="TONE_ICON[c.tone]" />
      <span class="w-36 shrink-0 text-gray-400">{{ c.label }}</span>
      <span :class="c.tone === 'good' ? 'text-gray-400' : 'text-gray-200'">{{ c.text }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import { notesState, loadNotes } from './build-notes'
import { buildChecks, healthLine, type CheckTone } from './build-checks'
import { loadCharLevels, currentChar, CHAR_LEVELS_KEY } from '../companion/char-level'
import { gameKey } from '../game-storage'

if (!notesState.value) loadNotes()
const TONE_ICON: Record<CheckTone, string> = { good: 'fa-check text-green-400', warn: 'fa-exclamation text-yellow-400', bad: 'fa-times text-red-400' }
const TONE_TEXT: Record<CheckTone, string> = { good: 'text-green-400', warn: 'text-yellow-300', bad: 'text-red-300' }
const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const)
const profile = computed(() => {
  const p = notesState.value?.profile
  return p && Object.keys(p.stats).length ? p : null
})
const playing = ref(currentChar(loadCharLevels())?.cls ?? '')
const onStorage = (e: StorageEvent) => { if (e.key === gameKey(CHAR_LEVELS_KEY)) playing.value = currentChar(loadCharLevels())?.cls ?? '' }
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener('storage', onStorage) })
const checks = computed(() => profile.value ? buildChecks(profile.value, game.value, playing.value) : [])
const line = computed(() => profile.value ? healthLine(checks.value, profile.value.stats) : null)
</script>
