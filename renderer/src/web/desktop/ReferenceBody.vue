<template>
  <!-- Deathloom fork (layout review step 2): Reference tab: recipes, Recent alerts (N18) and
       Help. Layout review 22 Dec 2026: cheat sheets and This league moved to the League tab. -->
  <SubTabView view="reference" :tabs="TABS">
    <template #default="{ sub }">
      <CheatSheetsBody v-if="sub === 'recipes'" key="recipes" only="recipes" />
      <RecentAlertsBody v-else-if="sub === 'alerts'" :key="`alerts-${game}`" />
      <HelpBody v-else />
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SubTabView from './SubTabView.vue'
import { REFERENCE_TABS } from './tabs'
import { AppConfig } from '@/web/Config'
import { LazyCheatSheetsBody as CheatSheetsBody, LazyHelpBody as HelpBody } from '../ui/LazyBodies'
import RecentAlertsBody from '../notice-log/RecentAlertsBody.vue'

const TABS = REFERENCE_TABS
const game = computed(() => AppConfig().game)
</script>
