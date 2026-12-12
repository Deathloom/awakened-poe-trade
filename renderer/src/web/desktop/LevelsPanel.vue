<template>
  <!-- Deathloom fork (app review wave S2): Pace log or Lab trials on their own on the
       All tab (both also sit in the Levelling guide panel's planner). Character and
       level come from the game log; the Lab's ascendancy notables need the levelling
       planner, which the All tab keeps running while this panel shows. -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 p-1 text-sm leading-tight text-gray-200">
    <PaceLog v-if="show === 'pace'" :levels="levels" :char-name="char?.name" />
    <LabHelper v-else :char-name="char?.name ?? ''" :progress="progress" :plan="currentPlan" />
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { CHAR_LEVELS_KEY, currentChar, loadCharLevels, progressOf, type CharLevels } from '../companion/char-level'
import { gameKey } from '@/web/game-storage'
import { currentPlan } from '../pob/plan-store'
import PaceLog from '../companion/PaceLog.vue'
import LabHelper from '../companion/LabHelper.vue'

defineProps<{ show: 'pace' | 'lab' }>()
const levels = ref<CharLevels>(loadCharLevels())
const onStorage = (e: StorageEvent) => { if (e.key === gameKey(CHAR_LEVELS_KEY)) levels.value = loadCharLevels() }
window.addEventListener('storage', onStorage)
onUnmounted(() => window.removeEventListener('storage', onStorage))
const char = computed(() => currentChar(levels.value))
const progress = computed(() => progressOf(levels.value, char.value?.name))
</script>
