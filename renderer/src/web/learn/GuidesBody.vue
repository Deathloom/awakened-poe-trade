<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 3): Learn → Guides and sites -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
    <div class="max-w-3xl p-3 space-y-3">
      <div class="flex items-center gap-2 text-gray-400">
        <span>Sites worth knowing for {{ poe2 ? 'Path of Exile 2' : 'Path of Exile' }}. Each opens in your browser.</span>
        <GameTag :game="poe2 ? 'poe2' : 'poe1'" />
      </div>
      <div v-for="g of groups" :key="g.title" class="rounded bg-gray-900 p-2">
        <div class="lg-head mb-1">{{ g.title }}</div>
        <div v-for="s of g.sites" :key="s.url" class="flex items-baseline gap-x-2 py-px">
          <a :href="s.url" target="_blank" rel="noopener noreferrer" class="text-blue-400 hover:underline shrink-0">{{ s.name }}<i class="fas fa-external-link-alt text-xs ml-1 text-gray-500" /></a>
          <span class="text-gray-400 truncate" :title="s.what">{{ s.what }}</span>
        </div>
      </div>
      <div class="text-gray-500 text-xs">Community sites are run by their own people, not GGG or Orbhoarder.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { guideGroups } from './guide-sites'

const poe2 = computed(() => AppConfig().game === 'poe2')
const groups = computed(() => guideGroups(poe2.value ? 'poe2' : 'poe1'))
</script>
