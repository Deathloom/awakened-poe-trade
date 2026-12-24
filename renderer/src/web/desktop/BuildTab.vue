<template>
  <!-- Deathloom fork (layout review step 5): Build tab. Gear, gems and tree, and
       Build progress (was only an All tab panel). -->
  <SubTabView view="build" :tabs="TABS">
    <template #default="{ sub }">
      <PobGearBody v-if="sub === 'build'" :active="true" desktop />
      <GetABuild v-else-if="sub === 'get'" />
      <!-- 22 Dec 2026: build sync (was Friends → Build sharing); the Friends tab went -->
      <div v-else-if="sub === 'sync'" class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
        <div class="max-w-3xl p-3 space-y-2">
          <div class="text-gray-400">Sync your builds and share them with friends, PoE1 and PoE2: sign in once with any Discord account, then builds sync by themselves (deletions too). Builds are encrypted on your PC and a friend sees them only after you approve. Shared builds show in Build → Gear, gems and tree → Switch build.</div>
          <BuildSync class="rounded bg-gray-900" />
          <div class="text-gray-500 text-xs"><i class="fas fa-mobile-alt mr-1" />Open this window on your phone: Settings → Phone and other devices.</div>
        </div>
      </div>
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
// build sync (Discord sign-in): loaded when the sub-tab opens
const BuildSync = defineAsyncComponent(() => import('../pob/BuildSync.vue'))
const poe2 = computed(() => isPoe2())

const TABS = BUILD_TABS
</script>
