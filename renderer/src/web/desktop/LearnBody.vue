<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 3): Learn tab, was Reference. Guides
       and sites (picked links per game) and Using Orbhoarder (Help). Recipes moved to
       Levelling, Recent alerts to the bell on the top bar, cheat sheets to League. -->
  <SubTabView view="learn" :tabs="TABS">
    <!-- new-player mode (22 Dec 2026): the Learning mode switch at the top of Learn -->
    <template #bar>
      <label class="ml-auto flex items-center gap-x-1 text-xs text-gray-400 cursor-pointer"
        title="For players new to Path of Exile: the window opens on Learn → Start here and Learn is the first tab. Turning it off keeps your progress.">
        <input type="checkbox" :checked="learning.on" @change="setOn(($event.target as HTMLInputElement).checked)">
        Learning mode
      </label>
    </template>
    <template #default="{ sub }">
      <StartHere v-if="sub === 'start'" :key="`start-${game}`" />
      <TipsBody v-else-if="sub === 'tips'" :key="`tips-${game}`" />
      <LessonsBody v-else-if="sub === 'basics'" :key="`basics-${game}`" />
      <ToursBody v-else-if="sub === 'tours'" :key="`tours-${game}`" />
      <GlossaryBody v-else-if="sub === 'glossary'" :key="`glossary-${game}`" />
      <GuidesBody v-else-if="sub === 'guides'" :key="`guides-${game}`" />
      <HelpBody v-else />
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import SubTabView from './SubTabView.vue'
import { LEARN_TABS } from './tabs'
import { AppConfig } from '@/web/Config'
import { learningState, setLearningOn } from '../learn/learning-store'
import { LazyHelpBody as HelpBody } from '../ui/LazyBodies'

const GuidesBody = defineAsyncComponent(async () => await import('../learn/GuidesBody.vue'))
const TipsBody = defineAsyncComponent(async () => await import('../learn/TipsBody.vue'))
const LessonsBody = defineAsyncComponent(async () => await import('../learn/LessonsBody.vue'))
const ToursBody = defineAsyncComponent(async () => await import('../learn/ToursBody.vue'))
const GlossaryBody = defineAsyncComponent(async () => await import('../learn/GlossaryBody.vue'))
const StartHere = defineAsyncComponent(async () => await import('../learn/StartHere.vue'))
const TABS = LEARN_TABS
const game = computed(() => AppConfig().game)
const learning = learningState
function setOn (on: boolean) { setLearningOn(on) }
</script>
