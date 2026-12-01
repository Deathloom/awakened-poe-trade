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
import { LazyPobGearBody as PobGearBody, LazyBuildProgressPanel as BuildProgressPanel } from '../ui/LazyBodies'

// wave R4: import box, build sites for the active game, friends' builds
const GetABuild = defineAsyncComponent(() => import('../pob/GetABuild.vue'))

const TABS = [
  { id: 'build', label: 'Gear, gems and tree', icon: 'fa-hammer', title: 'Gear, gems and tree of the active build' },
  { id: 'progress', label: 'Progress', icon: 'fa-tasks', title: 'Build progress: tree step, gem ticks, gear ticks, next upgrades' },
  { id: 'get', label: 'Get a build', icon: 'fa-file-import', title: 'Import a build, build sites for the game you play (PoE1 or PoE2) and friends\' builds' }
] as const
</script>
