<template>
  <!-- Deathloom fork (layout review step 5): Mapping tab. Everything for a map
       session: atlas tree, This session (map timer, loot), Map mods (Settings → Maps)
       Farming (profit per hour) and Loot split (wave R: was under Profit). Each is
       still a panel too (overlay, in game, All tab; Loot split in the Profit panel). -->
  <SubTabView view="mapping" :tabs="TABS">
    <template #default="{ sub }">
      <div v-if="sub === 'atlas'" class="h-full min-h-0 flex flex-col rounded bg-gray-800"><AtlasTreeMap /></div>
      <PlaySessionBody v-else-if="sub === 'session'" class="h-full" />
      <MapModsBody v-else-if="sub === 'mods'" />
      <div v-else-if="sub === 'split'" class="h-full min-h-0 rounded bg-gray-800 overflow-y-auto text-xs"><LootSplit /></div>
      <div v-else class="h-full min-h-0 rounded bg-gray-800 overflow-hidden"><MarketFarming /></div>
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import SubTabView from './SubTabView.vue'
import { MAPPING_TABS } from './tabs'
import AtlasTreeMap from '../atlas/LazyAtlasTreeMap'
import { LazyPlaySessionBody as PlaySessionBody } from '../ui/LazyBodies'
import { defineAsyncComponent } from 'vue'

const MarketFarming = defineAsyncComponent(() => import('../market-history/MarketFarming.vue'))
// Settings → Maps page (the mod list is big): loaded when the sub-tab opens
const MapModsBody = defineAsyncComponent(() => import('./MapModsBody.vue'))
const LootSplit = defineAsyncComponent(() => import('../money/LootSplit.vue'))
const TABS = MAPPING_TABS
</script>
