<template>
  <!-- Deathloom fork (layout review step 5): Build tab. Gear, gems and tree, and
       Build progress (was only an All tab panel). -->
  <SubTabView view="build" :tabs="TABS">
    <template #default="{ sub }">
      <PobGearBody v-if="sub === 'build'" :active="true" desktop />
      <GetABuild v-else-if="sub === 'get'" />
      <div v-else class="h-full min-h-0 rounded bg-gray-800"><BuildProgressPanel /></div>
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import SubTabView from './SubTabView.vue'
import { BUILD_TABS } from './tabs'
import { LazyPobGearBody as PobGearBody, LazyBuildProgressPanel as BuildProgressPanel } from '../ui/LazyBodies'

// wave R4: import box, build sites for the active game, friends' builds
const GetABuild = defineAsyncComponent(() => import('../pob/GetABuild.vue'))

const TABS = BUILD_TABS
</script>
