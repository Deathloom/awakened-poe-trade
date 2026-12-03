<template>
  <!-- Deathloom fork (layout review step 2): Reference tab. Things you look up:
       cheat sheets, recipes, League (planners and your own league tracking), Recent alerts (N18) and Help. The Cheat sheets
       panel (overlay, in game, All tab) still shows all of them in one. -->
  <SubTabView view="reference" :tabs="TABS">
    <template #default="{ sub }">
      <CheatSheetsBody v-if="sub === 'sheets'" key="sheets" only="sheets" />
      <CheatSheetsBody v-else-if="sub === 'recipes'" key="recipes" only="recipes" />
      <CheatSheetsBody v-else-if="sub === 'tracking'" :key="`tracking-${game}`" only="tracking" />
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
