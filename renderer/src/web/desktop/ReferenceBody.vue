<template>
  <!-- Deathloom fork (layout review step 2): Reference tab. Things you look up:
       cheat sheets, recipes, League (planners and your own league tracking), and Help. The Cheat sheets
       panel (overlay, in game, All tab) still shows all of them in one. -->
  <SubTabView view="reference" :tabs="TABS">
    <template #default="{ sub }">
      <CheatSheetsBody v-if="sub === 'sheets'" key="sheets" only="sheets" />
      <CheatSheetsBody v-else-if="sub === 'recipes'" key="recipes" only="recipes" />
      <CheatSheetsBody v-else-if="sub === 'tracking'" :key="`tracking-${game}`" only="tracking" />
      <HelpBody v-else />
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SubTabView from './SubTabView.vue'
import { AppConfig } from '@/web/Config'
import { LazyCheatSheetsBody as CheatSheetsBody, LazyHelpBody as HelpBody } from '../ui/LazyBodies'

const TABS = [
  { id: 'sheets', label: 'Cheat sheets', icon: 'fa-book', title: 'League mechanics: Covens, Betrayal, Heist, Delve, Sanctum, map mechanics (PoE2: ascendancy trials, Ritual, Breach, Delirium, Expedition, Abyss, atlas)' },
  { id: 'recipes', label: 'Recipes', icon: 'fa-balance-scale', title: 'Vendor recipes and the campaign bench recipes', poe1Only: true },
  // wave R: "League" (id kept so saved places stay): every league planner in one place
  { id: 'tracking', label: 'League', icon: 'fa-flag', title: 'This league: Thread planner, Viscera, Temple, Wombgifts, Challenges, league checklist and league recap (PoE2: league recap)' },
  { id: 'help', label: 'Help', icon: 'fa-question-circle', title: 'How to use Orbhoarder, where to get a build, FAQ' }
] as const
const game = computed(() => AppConfig().game)
</script>
