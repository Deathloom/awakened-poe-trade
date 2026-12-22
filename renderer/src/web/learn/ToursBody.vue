<template>
  <!-- Deathloom fork (new-player mode, 22 Dec 2026): Learn → Tours. Start any tour again
       at any time; done ticks are per game. -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
    <div class="max-w-2xl p-3 space-y-2">
      <div class="flex items-center gap-2 text-gray-400">
        <span>Short tours that open the real place and point at the real button. Some steps wait until you've done it in game.</span>
        <GameTag :game="game" />
      </div>
      <div v-for="t of tours" :key="t.id" class="rounded bg-gray-900 p-2 flex items-center gap-3">
        <i class="fas text-accent w-5 text-center" :class="t.icon" />
        <div class="flex-1">
          <div class="text-gray-100">{{ t.title }} <i v-if="done.has(t.id)" class="fas fa-check text-green-500 text-xs ml-1" title="Done" /></div>
          <div class="text-gray-400">{{ t.what }}<template v-if="t.steps.length"> · {{ t.steps.length }} steps</template></div>
        </div>
        <button class="px-3 py-0.5 rounded bg-accent/30 ring-1 ring-accent/60 hover:bg-accent/50 text-gray-100" @click="start(t.id)">{{ done.has(t.id) ? 'Again' : 'Start' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import GameTag from '@/web/ui/GameTag.vue'
import { tourOpen } from '../onboarding/tour-state'
import { guidedTour, toursDone, markTourDone } from './tour-store'
import { tourList } from './tours'

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const)
const tours = computed(() => tourList(game.value, { priceKey: '', overlayKey: '' }))
const done = ref(toursDone())
// a tour that just ended: show its tick
watch([guidedTour, tourOpen], () => { done.value = toursDone() })

function start (id: string) {
  if (id === 'window') { markTourDone('window'); tourOpen.value = true; return }
  guidedTour.value = id
}
</script>
