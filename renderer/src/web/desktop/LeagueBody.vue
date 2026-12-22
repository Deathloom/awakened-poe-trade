<template>
  <!-- Deathloom fork (layout review 22 Dec 2026, step 2): League tab. This league (PoE1:
       Covens of Umbra with Fate values and the planners; PoE2: the Conquerors helper),
       Mechanics (every other cheat sheet), Rewards (Content value, was Profit) and Recap.
       The Cheat sheets panel (overlay, in game, Dashboard) still shows them all in one. -->
  <SubTabView view="league" :tabs="TABS">
    <template #default="{ sub }">
      <CheatSheetsBody v-if="sub === 'this'" :key="`this-${game}`" only="league" />
      <CheatSheetsBody v-else-if="sub === 'mechanics'" :key="`mechanics-${game}`" only="sheets" />
      <RewardsBody v-else-if="sub === 'rewards'" :key="`rewards-${game}`" />
      <CheatSheetsBody v-else :key="`recap-${game}`" only="recap" />
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import SubTabView from './SubTabView.vue'
import { LEAGUE_TABS } from './tabs'
import { AppConfig } from '@/web/Config'
import { LazyCheatSheetsBody as CheatSheetsBody } from '../ui/LazyBodies'

const RewardsBody = defineAsyncComponent(async () => await import('../content-value/RewardsBody.vue'))
const TABS = LEAGUE_TABS
const game = computed(() => AppConfig().game)
</script>
