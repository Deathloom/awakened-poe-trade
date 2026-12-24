<template>
  <!-- Deathloom fork (layout review): a top tab with sub-tabs (Orbhoarder window) -->
  <div class="flex flex-col h-full min-h-0 gap-1">
    <div v-if="shown.length > 1 || $slots.bar" class="flex flex-wrap items-center gap-1 shrink-0">
      <SubTabBar :tabs="shown" :active="activeSub" :view="view" @pick="cur = $event" />
      <slot name="bar" />
      <!-- 100 ideas #76: this sub-tab in window 2 (Settings → General → Window 2) -->
      <button v-if="window2" class="ml-auto ui-btn ui-btn-quiet px-1 py-0 text-xs" :title="`Open ${view} → ${activeSub} in window 2`" :aria-label="'Open this sub-tab in window 2'" @click="openInWindow2"><i class="fas fa-external-link-square-alt mr-1" />Window 2</button>
    </div>
    <!-- UI review 13 Dec 2026: one short tip the first time a sub-tab with a hidden feature opens
         (not while this tab is kept hidden behind another one) -->
    <FirstTimeHint v-if="active" :id="`sub:${view}/${activeSub}`" :target="`${view}-${activeSub}`" />
    <div v-if="!right" class="flex-1 min-h-0">
      <slot :sub="activeSub" />
    </div>
    <!-- 22 Dec idea 40: wide window, two sub-tabs side by side (Settings → Appearance → Large screens) -->
    <div v-else class="flex-1 min-h-0 flex gap-2">
      <div class="flex-1 min-w-0 min-h-0"><slot :sub="activeSub" /></div>
      <div class="flex-1 min-w-0 min-h-0 flex flex-col gap-1">
        <div class="flex flex-wrap items-center gap-1 shrink-0" :aria-label="'Right side'">
          <span class="text-xs text-gray-500 mr-1" title="Large screens: a second sub-tab beside the first (Settings → Appearance)">Beside it</span>
          <SubTabBar :tabs="shown.filter(t => t.id !== activeSub)" :active="right" @pick="pickRight" />
        </div>
        <div :key="right" class="flex-1 min-h-0"><slot :sub="right" /></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { AppConfig, surfaceAppearance } from '@/web/Config'
import { parseSideSaved, secondSub, sideBySideOn, SIDE_KEY } from './side-by-side'
import { useSubTab } from './view-route'
import { isPoe2 } from './panels'
import { shownSubTabs, type SubTabDef } from './tabs'
import { learningState } from '../learn/learning-store'
import SubTabBar from './SubTabBar.vue'
import FirstTimeHint from '../ui/FirstTimeHint.vue'
import { Host } from '@/web/background/IPC'
import { IS_DESKTOP, IS_DESKTOP2 } from '@/web/hud/is-hud'

// poe1Only (wave 6): hidden while PoE2 is the active game
export type SubTab = SubTabDef
// active: false while the tab is kept mounted but hidden (Trade, Levelling); a missing
// boolean prop would read as false, so it defaults to true
// split: false for tabs that hold a website (Trade, Levelling), which can't show twice
const props = withDefaults(defineProps<{ view: string, tabs: readonly SubTab[], active?: boolean, split?: boolean }>(), { active: true, split: true })
const cur = useSubTab(props.view, props.tabs.map(t => t.id), props.tabs[0].id)
// cut list 22 Dec 2026: Learn's Game basics, Tours and Glossary show only in Learning mode
// (or while one is open, so a link to it still works)
const shown = computed(() => shownSubTabs(props.tabs, isPoe2() ? 'poe2' : 'poe1', learningState.value.on, cur.value))
// the saved sub-tab is kept for PoE1; PoE2 shows the first one it has
const activeSub = computed(() => shown.value.some(t => t.id === cur.value) ? cur.value : shown.value[0].id)
// 100 ideas #76: in window 1, while window 2 is switched on
const window2 = computed(() => IS_DESKTOP && !IS_DESKTOP2 && Host.isElectron && (AppConfig().pob as { window2?: { enabled?: boolean } } | undefined)?.window2?.enabled === true)
function openInWindow2 () {
  Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view: `${props.view}/${activeSub.value}`, window: 2 } })
}

// 22 Dec idea 40: side by side on a wide window
const width = ref(window.innerWidth)
const onResize = () => { width.value = window.innerWidth }
window.addEventListener('resize', onResize)
onUnmounted(() => { window.removeEventListener('resize', onResize) })
const saved = ref(parseSideSaved(localStorage.getItem(SIDE_KEY)))
const right = computed(() => {
  if (!props.split || !sideBySideOn(surfaceAppearance(AppConfig()).sideBySide, width.value, shown.value.length)) return undefined
  return secondSub(shown.value.map(t => t.id), activeSub.value, saved.value[props.view])
})
function pickRight (id: string) {
  saved.value = { ...saved.value, [props.view]: id }
  try { localStorage.setItem(SIDE_KEY, JSON.stringify(saved.value)) } catch {}
}
</script>
