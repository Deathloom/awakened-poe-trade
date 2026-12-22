<template>
  <!-- Deathloom fork (layout review step 5): Build tab. Gear, gems and tree, and
       Build progress (was only an All tab panel). -->
  <SubTabView view="build" :tabs="TABS">
    <template #default="{ sub }">
      <PobGearBody v-if="sub === 'build'" :active="true" desktop />
      <GetABuild v-else-if="sub === 'get'" />
      <!-- layout review 22 Dec 2026 (step 5): Jewel finders + Timeless jewels (PoE1), was Craft -->
      <div v-else-if="sub === 'jewels'" class="h-full min-h-0 rounded bg-gray-800 overflow-y-auto p-2 space-y-3">
        <JewelFinders />
        <TimelessExplorer v-if="!poe2" />
      </div>
      <div v-else class="h-full min-h-0 rounded bg-gray-800"><BuildProgressPanel /></div>
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { isPoe2 } from './panels'
import SubTabView from './SubTabView.vue'
import { BUILD_TABS } from './tabs'
import { LazyPobGearBody as PobGearBody, LazyBuildProgressPanel as BuildProgressPanel } from '../ui/LazyBodies'

// wave R4: import box, build sites for the active game, friends' builds
const GetABuild = defineAsyncComponent(() => import('../pob/GetABuild.vue'))
const JewelFinders = defineAsyncComponent(() => import('../pob/JewelFinders.vue'))
const TimelessExplorer = defineAsyncComponent(() => import('../craft/TimelessExplorer.vue'))
const poe2 = computed(() => isPoe2())

const TABS = BUILD_TABS
</script>
