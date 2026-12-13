<template>
  <!-- Deathloom fork (layout review): a top tab with sub-tabs (Orbhoarder window) -->
  <div class="flex flex-col h-full min-h-0 gap-1">
    <div v-if="shown.length > 1 || $slots.bar" class="flex flex-wrap items-center gap-1 shrink-0">
      <SubTabBar :tabs="shown" :active="activeSub" :view="view" @pick="cur = $event" />
      <slot name="bar" />
    </div>
    <!-- UI review 13 Dec 2026: one short tip the first time a sub-tab with a hidden feature opens
         (not while this tab is kept hidden behind another one) -->
    <FirstTimeHint v-if="active" :id="`sub:${view}/${activeSub}`" :target="`${view}-${activeSub}`" />
    <div class="flex-1 min-h-0">
      <slot :sub="activeSub" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useSubTab } from './view-route'
import { isPoe2 } from './panels'
import { shownSubTabs, type SubTabDef } from './tabs'
import SubTabBar from './SubTabBar.vue'
import FirstTimeHint from '../ui/FirstTimeHint.vue'

// poe1Only (wave 6): hidden while PoE2 is the active game
export type SubTab = SubTabDef
// active: false while the tab is kept mounted but hidden (Trade, Levelling); a missing
// boolean prop would read as false, so it defaults to true
const props = withDefaults(defineProps<{ view: string, tabs: readonly SubTab[], active?: boolean }>(), { active: true })
const cur = useSubTab(props.view, props.tabs.map(t => t.id), props.tabs[0].id)
const shown = computed(() => shownSubTabs(props.tabs, isPoe2() ? 'poe2' : 'poe1'))
// the saved sub-tab is kept for PoE1; PoE2 shows the first one it has
const activeSub = computed(() => shown.value.some(t => t.id === cur.value) ? cur.value : shown.value[0].id)
</script>
