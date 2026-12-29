<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 3): Learn tab, was Reference. Guides
       and sites (picked links per game) and Using Orbhoarder (Help). Recipes moved to
       Levelling, Recent alerts to the bell on the top bar, cheat sheets to League. -->
  <SubTabView view="learn" :tabs="TABS">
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
import { LazyHelpBody as HelpBody } from '../ui/LazyBodies'

const GuidesBody = defineAsyncComponent(async () => await import('../learn/GuidesBody.vue'))
const TipsBody = defineAsyncComponent(async () => await import('../learn/TipsBody.vue'))
const LessonsBody = defineAsyncComponent(async () => await import('../learn/LessonsBody.vue'))
const ToursBody = defineAsyncComponent(async () => await import('../learn/ToursBody.vue'))
const GlossaryBody = defineAsyncComponent(async () => await import('../learn/GlossaryBody.vue'))
const StartHere = defineAsyncComponent(async () => await import('../learn/StartHere.vue'))
const TABS = LEARN_TABS
const game = computed(() => AppConfig().game)
</script>
