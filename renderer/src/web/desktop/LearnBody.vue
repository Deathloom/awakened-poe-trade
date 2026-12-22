<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 3): Learn tab, was Reference. Guides
       and sites (picked links per game) and Using Orbhoarder (Help). Recipes moved to
       Levelling, Recent alerts to the bell on the top bar, cheat sheets to League. -->
  <SubTabView view="learn" :tabs="TABS">
    <template #default="{ sub }">
      <GuidesBody v-if="sub === 'guides'" :key="`guides-${game}`" />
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
const TABS = LEARN_TABS
const game = computed(() => AppConfig().game)
</script>
