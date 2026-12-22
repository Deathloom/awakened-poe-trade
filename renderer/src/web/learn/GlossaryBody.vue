<template>
  <!-- Deathloom fork (new-player mode, 22 Dec 2026): Learn → Glossary. Every game word in
       one searchable list, per game, in our own words. The same entries give the dotted
       underlines in guide lines and cheat sheets while Learning mode is on. -->
  <div class="h-full min-h-0 flex flex-col rounded bg-gray-800 text-sm">
    <div class="flex flex-wrap items-center gap-2 p-3 pb-2">
      <input v-model="q" type="search" class="px-2 py-1 rounded bg-gray-900 border border-gray-700 w-64"
        placeholder="Search a word, e.g. resistances" aria-label="Search the glossary">
      <span class="text-gray-500">{{ shown.length }} of {{ all.length }} words</span>
      <GameTag :game="game" />
      <span v-if="data" class="ml-auto text-xs text-gray-500" :title="`Checked against ${gameName} ${data.checked}. Tell us on Bug / Idea if a line is out of date.`">checked for {{ data.checked }}</span>
    </div>
    <div v-if="!data" class="px-3 text-gray-500">Loading…</div>
    <div v-else class="min-h-0 overflow-y-auto px-3 pb-3">
      <div v-if="!shown.length" class="text-gray-500">No word matches "{{ q }}". Try a shorter search.</div>
      <dl class="max-w-3xl">
        <div v-for="t of shown" :key="t.term" class="py-1 border-b border-gray-700/60">
          <dt class="text-gray-100 font-semibold">{{ t.term }}<span v-if="t.also?.length" class="text-gray-500 font-normal text-xs"> · also {{ t.also.slice(0, 3).join(', ') }}</span></dt>
          <dd class="text-gray-300">{{ t.meaning }}</dd>
        </div>
      </dl>
      <div class="text-gray-500 text-xs pt-2">Turn on Learning mode (top right) and these words get a dotted underline in the Levelling guide and the cheat sheets: hover for the meaning.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { useLearnData } from './learn-store'
import { searchGlossary } from './learn-data'

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const)
const gameName = computed(() => game.value === 'poe2' ? 'Path of Exile 2' : 'Path of Exile')
const data = computed(() => useLearnData(game.value).value)
const q = ref('')
const all = computed(() => data.value?.glossary ?? [])
const shown = computed(() => searchGlossary(all.value, q.value))
</script>
