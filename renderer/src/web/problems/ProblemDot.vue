<template>
  <!-- Deathloom fork (problem dot, 4 Dec 2026): dim when all is well, lights up
       (red: errors / no prices / PoB missing, amber: old prices / a scan missed lines)
       when something is wrong; hover for what and what to do -->
  <ui-popover :delay="[150, null]" placement="bottom-end" class="shrink-0 inline-flex">
    <template #target>
      <button class="problem-dot-btn px-1.5 py-1 rounded-md leading-none" :class="btnClass"
        :aria-label="list.length ? `${list.length} problem${list.length === 1 ? '' : 's'}` : 'No problems'"
        @click="openLog">
        <span class="problem-dot inline-block rounded-full" :class="dotClass" />
      </button>
    </template>
    <template #content>
      <div class="text-sm text-gray-900 py-1" style="max-width: 26rem;">
        <div v-if="!list.length" class="px-1">All good: prices are fresh, Path of Building is found and nothing went wrong.</div>
        <div v-if="!list.length" class="px-1 pt-1.5">
          <button class="px-2 rounded bg-gray-200 hover:bg-gray-300" @click="openLog"><i class="fas fa-stethoscope mr-1" />Run checks</button>
        </div>
        <template v-else>
          <div class="px-1 pb-1 font-semibold">{{ list.length === 1 ? 'Something is wrong' : `${list.length} things are wrong` }}</div>
          <div v-for="p of list" :key="p.key + (p.game ?? '')" class="px-1 py-0.5 flex gap-x-2">
            <i class="fas mt-0.5" :class="[ICONS[p.key], isRed(p) ? 'text-red-600' : 'text-amber-600']" />
            <div class="min-w-0">
              <div class="break-words">{{ p.text }}</div>
              <div v-if="p.fix" class="text-xs text-gray-600">{{ p.fix }}</div>
            </div>
          </div>
          <div class="flex gap-x-2 px-1 pt-1.5">
            <button class="px-2 rounded bg-gray-200 hover:bg-gray-300" @click="openLog"><i class="fas fa-stethoscope mr-1" />Run checks and error log</button>
            <button v-if="list.some(p => p.key === 'errors')" class="px-2 rounded bg-gray-200 hover:bg-gray-300" @click="markErrorsSeen">Mark errors as seen</button>
          </div>
        </template>
      </div>
    </template>
  </ui-popover>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Problem, ProblemKey } from '@ipc/types'
import UiPopover from '@/web/ui/Popover.vue'
import { useProblems, markErrorsSeen } from './problems'

const emit = defineEmits<{ (e: 'open-log'): void }>()

const ICONS: Record<ProblemKey, string> = {
  prices: 'fa-coins',
  scan: 'fa-eye',
  pob: 'fa-hammer',
  errors: 'fa-exclamation-triangle',
  game: 'fa-gamepad',
  hotkeys: 'fa-keyboard'
}

const list = useProblems()

function isRed (p: Problem) { return p.level === 'error' }

const red = computed(() => list.value.some(isRed))
const dotClass = computed(() => !list.value.length ? 'bg-gray-600' : red.value ? 'bg-red-500 problem-dot-lit' : 'bg-amber-400 problem-dot-lit')
const btnClass = computed(() => list.value.length ? 'hover:bg-gray-700' : 'hover:bg-gray-700 opacity-70')

function openLog () { emit('open-log') }
</script>

<style>
.problem-dot { width: 0.6rem; height: 0.6rem; }
.problem-dot-lit { box-shadow: 0 0 6px currentColor; animation: problem-dot-pulse 2s ease-in-out 3; }
.problem-dot-lit.bg-red-500 { color: rgb(239 68 68); }
.problem-dot-lit.bg-amber-400 { color: rgb(251 191 36); }
@keyframes problem-dot-pulse { 50% { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .problem-dot-lit { animation: none; } }
</style>
