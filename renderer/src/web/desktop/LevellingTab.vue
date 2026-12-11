<template>
  <!-- Deathloom fork (layout review step 5): Levelling tab. Guide + planner, and
       the Lab (poelab.com) that used to be its own tab: you do the lab while
       levelling. The Lab page stays alive once opened; the guide only runs while
       its sub-tab is shown. -->
  <SubTabView view="levelling" :tabs="TABS">
    <!-- backlog #11: level-up card over the game -->
    <template #bar>
      <label class="ml-auto flex items-center gap-x-1 text-xs text-gray-500 cursor-pointer"
        title="When your character levels up and there is something to do (passive points left, a gem of your build you can use now, a new levelling tree), a short card shows over the game for 15 seconds. From your Path of Building build and the game log.">
        <input type="checkbox" :checked="pingOn" @change="togglePing(($event.target as HTMLInputElement).checked)">
        Level-up card over the game
      </label>
    </template>
    <template #default="{ sub: s }">
      <LevellingBody v-if="active && s === 'guide'" />
      <div v-if="labOpened" v-show="s === 'lab'" class="h-full min-h-0"><LabSiteBody /></div>
      <!-- wave R: the campaign bench recipes next to the guide (also Reference → Recipes) -->
      <div v-if="s === 'bench'" class="h-full min-h-0 rounded bg-gray-800 overflow-y-auto px-3 py-2 text-sm leading-snug"><BenchRecipes /></div>
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { defineAsyncComponent, ref, watch } from 'vue'
import SubTabView from './SubTabView.vue'
import LabSiteBody from './LabSiteBody.vue'
import { useSubTab } from './view-route'
import { LEVELLING_TABS } from './tabs'
import { LazyLevellingBody as LevellingBody } from '../ui/LazyBodies'
import { levelPingOn, setLevelPingOn } from '../companion/level-ping'

// needs the campaign route (~57 kB): loaded when its sub-tab opens
const BenchRecipes = defineAsyncComponent(() => import('../cheats/BenchRecipes.vue'))

const props = defineProps<{ active: boolean }>()
const TABS = LEVELLING_TABS
const sub = useSubTab('levelling', TABS.map(t => t.id), 'guide')
const labOpened = ref(props.active && sub.value === 'lab')
watch(() => props.active && sub.value === 'lab', (on) => { if (on) labOpened.value = true })
const pingOn = ref(levelPingOn())
function togglePing (on: boolean) {
  pingOn.value = on
  setLevelPingOn(on)
}
</script>
