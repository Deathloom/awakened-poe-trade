<template>
  <!-- Deathloom fork (16 Nov 2026): Craft tab of the Orbhoarder window -->
  <div class="h-full min-h-0 flex flex-col rounded-lg bg-gray-800 p-3 craft-root">
    <!-- UI review 13 Dec 2026: the shared sub-tab bar (Ctrl+K, Help links and the ? open these) -->
    <SubTabBar class="mb-3 shrink-0" :tabs="shownTabs" :active="tab" view="craft" @pick="setTab($event as Tab)" />
    <div class="flex-1 min-h-0">
      <!-- PoE2 since 13 Dec 2026: its own simulator (no Alteration, Chaos swaps one mod, desecration) -->
      <CraftSimulatorPoe2 v-if="tab === 'craft' && isPoe2" />
      <CraftSimulator v-else-if="tab === 'craft'" />
      <TimelessExplorer v-else-if="tab === 'timeless'" />
      <!-- Codex tools 1/3: Divine Orb re-roll odds (PoE2 too) -->
      <DivineReroll v-else-if="tab === 'divine'" />
      <!-- wave R (1 Dec 2026): Crafting costs moved here from Profit -->
      <div v-else-if="tab === 'costs'" class="h-full min-h-0 overflow-hidden"><MarketCrafting /></div>
      <!-- Gerhard 1 Dec 2026: the W12 jewel finders next to the timeless jewels too
           (still under Build progress as well); PoE2 too since 12 Dec 2026 -->
      <div v-else class="h-full overflow-y-auto"><JewelFinders /></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onUnmounted } from 'vue'
import { AppConfig } from '@/web/Config'
import { CRAFT_REQUEST_EVENT, CRAFT_REQUEST_KEY, loadCraftRequest } from './craft-request'
import CraftSimulator from './CraftSimulator.vue'
import TimelessExplorer from './TimelessExplorer.vue'
import JewelFinders from '../pob/JewelFinders.vue'
import { CRAFT_TABS, shownSubTabs } from '../desktop/tabs'
import { useSubTab } from '../desktop/view-route'
import SubTabBar from '../desktop/SubTabBar.vue'

const CraftSimulatorPoe2 = defineAsyncComponent(async () => await import('./CraftSimulatorPoe2.vue'))
const DivineReroll = defineAsyncComponent(async () => await import('./DivineReroll.vue'))
const MarketCrafting = defineAsyncComponent(async () => await import('../market-history/MarketCrafting.vue'))

const TABS = CRAFT_TABS
type Tab = typeof TABS[number]['id']
// UI review 13 Dec 2026: the window's shared sub-tab (view-route.ts; the old
// 'deathloom.craft-tab.v1' choice moved over once), so Ctrl+K, Help links and the ? open it
const saved = useSubTab('craft', TABS.map(t => t.id), 'craft')
// PoE2: crafting costs (PoE1 crafting currency) and timeless jewels use PoE1 data;
// the simulator (own PoE2 version), Divine re-roll and the jewel finders work in both
const isPoe2 = computed(() => AppConfig().game === 'poe2')
const shownTabs = computed(() => shownSubTabs(TABS, isPoe2.value ? 'poe2' : 'poe1'))
// a PoE1-only tab while PoE2 is played: the first one PoE2 has (the saved tab is kept for PoE1)
const tab = computed<Tab>(() => shownTabs.value.some(t => t.id === saved.value) ? saved.value : shownTabs.value[0].id)
function setTab (t: Tab) {
  saved.value = t
}
// "Craft it" from the build gear: show the simulator (PoE1 sends the item; the
// tab opens on the simulator in both games)
const toCraft = () => { saved.value = 'craft' }
// the request came before this tab was open (Build tab → Craft it): the simulator
// picks it up, so open on it
const pending = loadCraftRequest()
if (pending && Date.now() - pending.at < 60_000) toCraft()
const onStorage = (e: StorageEvent) => { if (e.key === CRAFT_REQUEST_KEY && e.newValue) toCraft() }
window.addEventListener(CRAFT_REQUEST_EVENT, toCraft)
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener(CRAFT_REQUEST_EVENT, toCraft); window.removeEventListener('storage', onStorage) })
</script>

<style>
/* Deathloom fork: flat, readable controls (first piece of the new look) */
.craft-root { font-size: 0.875rem; }
.craft-field { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.75rem; color: theme('colors.gray.400'); }
.craft-input {
  background: theme('colors.gray.900'); color: theme('colors.gray.100');
  border: 1px solid theme('colors.gray.700'); border-radius: 0.375rem;
  padding: 0.3rem 0.5rem; font-size: 0.875rem; outline: none;
}
.craft-input:focus { border-color: rgb(var(--accent)); }
.craft-btn, .craft-btn-primary {
  border-radius: 0.375rem; padding: 0.35rem 0.85rem; font-size: 0.875rem; white-space: nowrap;
}
.craft-btn { background: rgb(var(--g-700)); color: rgb(var(--g-100)); }
.craft-btn:hover:not(:disabled) { background: rgb(var(--g-600)); }
/* same look as .ui-btn-primary (accent tint), so the main action matches the rest of the app */
.craft-btn-primary { background: rgb(var(--accent) / 0.25); box-shadow: inset 0 0 0 1px rgb(var(--accent) / 0.6); color: rgb(var(--g-100)); }
.craft-btn-primary:hover:not(:disabled) { background: rgb(var(--accent) / 0.4); }
.craft-btn:disabled, .craft-btn-primary:disabled { opacity: 0.45; cursor: default; }
.craft-panel { background: theme('colors.gray.900'); border-radius: 0.5rem; padding: 0.75rem; }
.craft-card { background: theme('colors.gray.900'); border-radius: 0.5rem; padding: 0.6rem 0.75rem; border: 1px solid transparent; }
.craft-card-mine { border-color: theme('colors.green.700'); }
.craft-heading { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: theme('colors.gray.500'); margin-bottom: 0.4rem; }
.craft-mod { padding: 0.35rem 0.4rem; border-radius: 0.375rem; }
.craft-mod:hover { background: theme('colors.gray.800'); }
.craft-mod-on { background: theme('colors.gray.800'); }
.craft-stat { font-size: 1.15rem; font-weight: 600; color: theme('colors.gray.100'); }
.craft-stat-label { font-size: 0.7rem; color: theme('colors.gray.500'); }
/* section headers of the jewel finders (Build progress gets these from the levelling pane) */
.craft-root .lg-head {
  font-size: 0.7rem; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;
  color: #9ca3af; border-bottom: 1px solid #374151; padding-bottom: 2px; margin-bottom: 3px;
}
.craft-root .lg-head button, .craft-root .lg-head .normal-case { text-transform: none; letter-spacing: 0; font-weight: 400; }
.craft-root .lg-sub { font-size: 0.7rem; color: #6b7280; margin-top: 2px; }
.craft-error { color: theme('colors.yellow.300'); font-size: 0.875rem; }
</style>
