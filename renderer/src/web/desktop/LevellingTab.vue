<template>
  <!-- Deathloom fork (layout review step 5): Levelling tab. Guide + planner, and
       the Lab (poelab.com) that used to be its own tab: you do the lab while
       levelling. The Lab page stays alive once opened; the guide only runs while
       its sub-tab is shown. -->
  <SubTabView view="levelling" :tabs="TABS" :active="active" :split="false">
    <!-- backlog #11: level-up card over the game -->
    <template #bar>
      <label class="ml-auto flex items-center gap-x-1 text-xs text-gray-500 cursor-pointer" data-tour="level-ping"
        title="When your character levels up and there is something to do (passive points left, a gem of your build you can use now, a new levelling tree), a short card shows over the game for 15 seconds. From your Path of Building build and the game log.">
        <input type="checkbox" :checked="pingOn" @change="togglePing(($event.target as HTMLInputElement).checked)">
        Level-up card over the game
      </label>
    </template>
    <template #default="{ sub: s }">
      <LevellingBody v-if="active && s === 'guide'" />
      <!-- layout review 22 Dec 2026 (step 3): Trials. PoE1: the Lab page (never loaded while
           PoE2 is played); PoE2: the ascendancy trials sheet. Cut list 22 Dec 2026: Recipes went
           (the vendor and bench recipes are in League → Mechanics and the Cheat sheets panel). -->
      <div v-if="labOpened && !poe2" v-show="s === 'trials'" class="h-full min-h-0"><LabSiteBody /></div>
      <CheatSheetsBody v-if="poe2 && s === 'trials'" key="trials" only="trials" />
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SubTabView from './SubTabView.vue'
import LabSiteBody from './LabSiteBody.vue'
import { shownSub } from './view-route'
import { isPoe2 } from './panels'
import { LEVELLING_TABS } from './tabs'
import { LazyLevellingBody as LevellingBody, LazyCheatSheetsBody as CheatSheetsBody } from '../ui/LazyBodies'
import { levelPingOn, setLevelPingOn } from '../companion/level-ping'

const props = defineProps<{ active: boolean }>()
const TABS = LEVELLING_TABS
// UI review 13 Dec 2026: the sub-tab actually shown (a saved Lab is not shown in PoE2),
// so the Lab page only loads once you really open it, and again after a game switch
const poe2 = computed(() => isPoe2())
const labShown = computed(() => props.active && shownSub('levelling') === 'trials')
const labOpened = ref(labShown.value)
watch(labShown, (on) => { if (on) labOpened.value = true })
const pingOn = ref(levelPingOn())
function togglePing (on: boolean) {
  pingOn.value = on
  setLevelPingOn(on)
}
</script>
