<template>
  <!-- Deathloom fork: desktop window (index.html?desktop). All panels in one
       normal window for a second screen; live with the game like the overlay. -->
  <div class="desktop-root relative flex flex-col h-full text-gray-200">
    <div class="desktop-topbar flex items-center gap-x-1 px-2 py-1 bg-gray-800 border-b border-gray-700 shrink-0 whitespace-nowrap overflow-x-auto">
      <span class="text-gray-300 mr-3 flex items-center shrink-0 font-semibold"><img src="/images/orbhoarder.svg" class="w-6 h-6 mr-1.5 lg-logo" alt="" /><span class="hidden 2xl:inline">Orbhoarder</span><span v-if="IS_DESKTOP2" class="text-gray-500" title="Second window: its own tabs, layout and look"> 2</span></span>
      <!-- layout review 22 Dec 2026 (step 6): Learn and Settings are buttons on the right of the bar -->
      <button v-for="v of tabViews" :key="v.key" class="shrink-0 px-2 py-1 rounded-md text-sm"
        :class="view === v.key ? 'bg-blue-600/25 text-blue-100 lg-tab-active' : 'text-gray-400 hover:text-gray-100 hover:bg-gray-700'"
        :title="`${v.label}: ${titleFor(v, game)}${nf.newFor(v.key) ? `\nNew in this update: ${nf.newFor(v.key)!.what}` : ''}`" :aria-label="v.label" :data-tour="v.key" @click="setView(v.key)">
        <!-- UI review 13 Dec 2026: names show from medium width (icons alone on a narrow window) -->
        <img :src="$icon(TAB_ART[v.key] ?? 'glyph')" class="inline-block w-5 h-5 -my-1 align-middle md:mr-1.5" alt="" /><span class="hidden md:inline">{{ v.label }}</span><span v-if="nf.newFor(v.key)" class="inline-block w-1.5 h-1.5 ml-1 rounded-full bg-blue-400 align-top" aria-label="new in this update" /></button>
      <!-- 100 ideas #50: Learning mode keeps some tabs back until your first map -->
      <button v-if="waitingTabs.length" class="shrink-0 px-2 py-1 rounded-md text-xs text-gray-500 hover:text-gray-100 hover:bg-gray-700"
        :title="`Learning mode shows ${waitingNames} after your first ${poe2 ? 'waystone' : 'map'}. Show them now (for good).`" @click="showAllTabs">+{{ waitingTabs.length }} tabs</button>
      <select v-if="view === 'overview'" class="shrink-0 ml-auto rounded-md bg-transparent text-xs text-gray-400 hover:text-gray-100 px-1 py-1"
        :title="`Which Dashboard layout shows. Auto: Mapping from your first map, Levelling again when a new character starts (${poe2 ? 'The Riverbank' : 'The Twilight Strand'}). Trader: trades, prices and Market search. Each layout is edited on its own.`"
        data-tour="layout" aria-label="Dashboard layout"
        :value="layoutPref" @change="setLayoutPref(($event.target as HTMLSelectElement).value as LayoutPref)">
        <option value="auto">Auto ({{ layoutMode() === 'mapping' ? 'Mapping' : 'Levelling' }})</option>
        <option value="levelling">Levelling layout</option>
        <option value="mapping">Mapping layout</option>
        <option value="trader">Trader layout</option>
      </select>
      <button v-if="view === 'overview'" class="shrink-0 ml-1 px-2 py-1 rounded-md text-xs"
        :class="editLayout ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-100 hover:bg-gray-700'"
        title="Add, remove, move and resize the panels on the Dashboard" @click="editLayout = !editLayout">
        <i class="fas fa-th mr-1" />{{ editLayout ? 'Done' : 'Edit layout' }}</button>
      <span class="shrink-0 text-xs text-gray-500" :class="view === 'overview' ? 'ml-3' : 'ml-auto'" :title="playingHelp" data-tour="status">{{ status }}</span>
      <!-- 4 Dec 2026: lights up when something is wrong (hover: what; click: error log) -->
      <ProblemDot class="ml-3" @open-log="goTo('settings/tools')" />
      <!-- 4 Dec 2026: Jump to anything (Ctrl+K) -->
      <button class="shrink-0 ml-3 px-2 py-1 rounded-md text-xs text-gray-400 hover:text-gray-100 hover:bg-gray-700"
        :title="`Jump to any tab, tool or setting (${paletteKey || 'no key: Settings → Hotkeys'})`" aria-label="Jump to anything" data-tour="palette" @click="paletteOpen = true"><i class="fas fa-search" /></button>
      <!-- layout review 22 Dec 2026 (step 6): Learn, labelled, first of the right-hand buttons -->
      <button v-if="!learningState.on" class="shrink-0 ml-3 px-2 py-1 rounded-md text-xs" :class="view === 'learn' ? 'bg-blue-600/25 text-blue-100 lg-tab-active' : 'text-gray-400 hover:text-gray-100 hover:bg-gray-700'"
        :title="`Learn: ${titleFor(learnView, game)}`" aria-label="Learn" data-tour="learn" @click="setView('learn')">
        <i class="fas fa-graduation-cap mr-1" />Learn<span v-if="nf.newFor('learn')" class="inline-block w-1.5 h-1.5 ml-1 rounded-full bg-blue-400 align-top" aria-label="new in this update" /></button>
      <!-- wave S1: this tab's part of Help -->
      <!-- layout review 22 Dec 2026 (step 3): Recent alerts, was Reference → Recent alerts -->
      <button class="shrink-0 ml-3 px-2 py-1 rounded-md text-xs" :class="bellOpen ? 'bg-blue-600/25 text-blue-100' : 'text-gray-400 hover:text-gray-100 hover:bg-gray-700'"
        title="Recent alerts: the last 7 days of whispers, price alerts, map warnings, PoB problems, friends' board matches and patch notes" aria-label="Recent alerts" :aria-expanded="bellOpen" data-tour="alerts" @click="bellOpen = !bellOpen"><i class="fas fa-bell" /></button>
      <button v-if="!(view === 'learn' && shownSub('learn') === 'help')" class="shrink-0 ml-3 px-2 py-1 rounded-md text-xs text-gray-400 hover:text-gray-100 hover:bg-gray-700"
        :title="`Help for ${VIEWS.find(v => v.key === view)?.label}`" aria-label="Help for this tab" data-tour="help" @click="helpHere"><i class="fas fa-question-circle" /></button>
      <button class="shrink-0 ml-1 px-2 py-1 rounded-md text-xs text-gray-400 hover:text-gray-100 hover:bg-gray-700"
        title="Report a bug or suggest a feature" data-tour="feedback" @click="feedback = 'bug'">
        <i class="fas fa-bug mr-1" />Bug<span class="text-gray-600 mx-1">/</span><i class="fas fa-lightbulb mr-1" />Idea</button>
      <!-- layout review 22 Dec 2026 (step 6): Settings, last on the bar -->
      <button class="shrink-0 ml-1 px-2 py-1 rounded-md text-xs" :class="view === 'settings' ? 'bg-blue-600/25 text-blue-100 lg-tab-active' : 'text-gray-400 hover:text-gray-100 hover:bg-gray-700'"
        :title="`Settings: ${titleFor(settingsView, game)}`" aria-label="Settings" data-tour="settings" @click="setView('settings')"><i class="fas fa-cog" /></button>
    </div>

    <!-- an update is downloaded: install from here (it also installs by itself once the game is closed) -->
    <div v-if="readyVersion && dismissed !== readyVersion"
      class="flex items-center gap-x-3 px-3 py-1 bg-green-900 border-b border-green-700 text-sm shrink-0">
      <i class="fas fa-download text-green-300" />
      <span class="text-green-100">Orbhoarder <b>{{ readyVersion }}</b> is downloaded and ready to install.</span>
      <span class="text-xs text-green-300">{{ playing ? 'Installing restarts Orbhoarder (the game keeps running).' : 'Takes a few seconds; Orbhoarder starts again by itself.' }}</span>
      <button class="ml-auto px-3 rounded bg-green-600 hover:bg-green-500 text-white" @click="installUpdate">Install now</button>
      <button class="text-green-300 hover:text-white" title="Later (installs by itself when the game isn't running)" @click="dismissed = readyVersion">Later</button>
    </div>

    <!-- Deathloom fork (Q6): price alerts that fired (also on a phone opened with the QR link) -->
    <PriceAlertBanner />

    <!-- All: customisable (Edit layout in the top bar) -->
    <AllLayout v-if="view === 'overview'" class="lg-view lg-all" :editing="editLayout" @done="editLayout = false" />
    <div v-else-if="view !== 'trade' && view !== 'levelling' && !marketNinja" class="flex-1 min-h-0 p-2">
      <div :key="view" class="h-full min-h-0 lg-view">
        <BuildTab v-if="view === 'build'" />
        <MappingBody v-else-if="view === 'mapping'" />
        <LeagueBody v-else-if="view === 'league'" />
        <FriendsBody v-else-if="view === 'friends'" />
        <!-- Market: watchlist | poe.ninja overview (drag the line to resize) -->
        <div v-else-if="view === 'market'" ref="marketEl" class="flex h-full min-h-0">
          <div class="min-w-0 min-h-0" :style="{ flex: `${market.sizes.value[0]} 1 0` }"><MarketHistoryBody :active="true" fill :tabs="false" /></div>
          <SplitGutter dir="x" @drag="d => market.drag(0, d, marketEl?.clientWidth ?? 0)" @end="market.save" @reset="market.reset" />
          <div class="min-w-0 min-h-0" :style="{ flex: `${market.sizes.value[1]} 1 0` }"><MarketOverview /></div>
        </div>
        <CraftBody v-else-if="view === 'craft'" />
        <DesktopSettings v-else-if="view === 'settings'" />
        <LearnBody v-else-if="view === 'learn'" />
      </div>
    </div>
    <!-- Trade (whispers, search, trade site): kept alive once opened, so the trade
         site stays signed in and keeps its page -->
    <div v-if="tradeOpened" v-show="view === 'trade'" class="flex-1 min-h-0 p-2">
      <TradeBody :active="view === 'trade'" />
    </div>
    <!-- Levelling (guide, Lab): kept once opened so the Lab page (poelab.com) stays
         alive like the Trade site; the guide itself only runs while it's shown -->
    <div v-if="levellingOpened" v-show="view === 'levelling'" class="flex-1 min-h-0 p-2">
      <LevellingTab :active="view === 'levelling'" />
    </div>
    <!-- Web (poe.ninja: stash tracker, builds, economy): kept once opened so the
         page stays signed in, like the Trade site -->
    <!-- layout review 22 Dec 2026 (step 4): poe.ninja is Market → poe.ninja, full width, with
         Market's sub-tabs above it; still kept once opened so it stays signed in -->
    <div v-if="webOpened" v-show="marketNinja" class="flex-1 min-h-0 p-2 flex flex-col gap-1">
      <SubTabBar :tabs="marketSubs" active="ninja" view="market" class="shrink-0" @pick="setSub('market', $event)" />
      <div class="flex-1 min-h-0"><NinjaSiteBody /></div>
    </div>
    <!-- first-run setup (opens by itself on a new install) -->
    <WidgetSetupGuide v-if="!IS_DESKTOP2" desktop />
    <!-- after an update (not while the setup guide is open) -->
    <WhatsNew v-if="!IS_DESKTOP2" :active="!desktopSetupShown" />
    <!-- Deathloom fork (Q27): first-run tour (own chunk, loaded when it opens) -->
    <OnboardingTour v-if="tourOpen && !IS_DESKTOP2" @view="viewFromHotkey" />
    <!-- 100 ideas #84: the window's keys (press ?) -->
    <div v-if="keysHelpOpen" class="fixed inset-0 z-40 flex items-center justify-center bg-black/40" @click.self="keysHelpOpen = false">
      <div class="bg-gray-800 border border-gray-600 rounded shadow-lg p-3 text-sm w-96" role="dialog" aria-label="Keys in this window">
        <div class="flex items-center mb-2"><span class="text-gray-100 font-semibold">Keys in this window</span>
          <button class="ml-auto text-gray-400 hover:text-gray-100" aria-label="Close" @click="keysHelpOpen = false"><i class="fas fa-times" /></button></div>
        <div v-for="k of keysHelp" :key="k.keys" class="flex gap-3 py-0.5"><span class="w-28 shrink-0 text-gray-100 font-mono text-xs pt-px">{{ k.keys }}</span><span class="text-gray-300">{{ k.what }}</span></div>
        <div class="text-gray-500 text-xs mt-2">Keys over the game are in Settings → Hotkeys.</div>
      </div>
    </div>
    <!-- new-player mode (22 Dec 2026): a "do it" tour from Learn → Tours -->
    <GuidedTour v-if="guidedTour && !tourOpen && !IS_DESKTOP2" :key="guidedTour" />
    <FeedbackDialog v-if="feedback" :initial="feedback" @close="feedback = null" />
    <CommandPalette v-model:open="paletteOpen" @pick="e => goTo(e.go)" />
    <!-- UI review 13 Dec 2026: first-time tips (one at a time, each once; Help → Show tips again) -->
    <FirstTimeHint :id="`tab:${view}`" :target="view" />
    <FirstTimeHint id="palette" target="palette" />
    <FirstTimeHint v-if="view !== 'learn'" id="help-here" target="help" />
    <!-- layout review 22 Dec 2026 (step 3): the bell's list (Escape or the bell closes it) -->
    <div v-if="bellOpen" class="fixed inset-0 z-40" @click.self="bellOpen = false" @keydown.esc="bellOpen = false">
      <div class="absolute right-2 top-10 w-[34rem] max-w-[95vw] max-h-[75vh] flex flex-col rounded bg-gray-800 border border-gray-600 shadow-lg" role="dialog" aria-label="Recent alerts">
        <div class="flex items-center px-2 py-1 border-b border-gray-700 shrink-0 text-sm">
          <span class="lg-head"><i class="fas fa-bell mr-1 text-gray-500" />Recent alerts</span>
          <button class="ui-btn ui-btn-quiet ml-auto" aria-label="Close" @click="bellOpen = false"><i class="fas fa-times" /></button>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto"><RecentAlertsBody :key="`alerts-${game}`" /></div>
      </div>
    </div>
    <UndoToast />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onUnmounted, ref, watch } from 'vue'
import { loadSession, SESSION_KEY } from '../companion/char-level'
import { gameKey } from '@/web/game-storage'
import { Host } from '@/web/background/IPC'
import { useNewFeatures } from './new-features-store'
import {
  LazyMarketOverview as MarketOverview,
  LazyMarketHistoryBody as MarketHistoryBody,
  LazyCraftBody as CraftBody
} from '../ui/LazyBodies'
import SplitGutter from './SplitGutter.vue'
import LeagueBody from './LeagueBody.vue'
import { learningState, setLearningOn, showAllTabs } from '../learn/learning-store'
import { useNow } from '../ui/use-now'
import { orderTabs, tabsWaiting } from '../learn/learning-mode'
import { readStartFacts } from '../learn/learn-facts'
import SubTabBar from './SubTabBar.vue'
import { useSplit } from './split'
import DesktopSettings from './DesktopSettings.vue'
import FeedbackDialog from './FeedbackDialog.vue'
import TradeBody from './TradeBody.vue'
import LevellingTab from './LevellingTab.vue'
import NinjaSiteBody from './NinjaSiteBody.vue'
import BuildTab from './BuildTab.vue'
import MappingBody from './MappingBody.vue'
import { tradeTabRequest } from './trade-tab'
import { IS_DESKTOP2, readWindowKey, windowKey } from '@/web/hud/is-hud'
import AllLayout from './AllLayout.vue'
import { isPoe2, POE1_ONLY_VIEWS } from './panels'
import LearnBody from './LearnBody.vue'
import RecentAlertsBody from '../notice-log/RecentAlertsBody.vue'
import { VIEWS, TAB_ART, titleFor, type ViewKey } from './tabs'
import { currentSub, hasSavedSub, resolveView, setSub, shownSub } from './view-route'
import { isHelpKey, isTypingTarget, subForKey, windowKeys, viewForThisWindow } from './window-keys'
import FirstTimeHint from '../ui/FirstTimeHint.vue'
import { resetHints } from '../onboarding/hints'
import { openHelpFor, settingsPageRequest, viewRequest } from '../help/help-nav'
import CommandPalette from '../palette/CommandPalette.vue'
import UndoToast from '../undo/UndoToast.vue'
import ProblemDot from '../problems/ProblemDot.vue'
import { DEFAULT_PALETTE_KEY, keyMatches, routeOf } from '../palette/palette-index'
import { allSubTabs, movedSubTab, subTabsFor } from './tabs'
import { layoutPref, layoutMode, setLayoutPref, useLayoutPhase } from './all-layout'
import type { LayoutPref } from './layout-phase'
import PriceAlertBanner from '../market-history/PriceAlertBanner.vue'
import { trackTabUse } from '../usage/usage-track'

// Deathloom fork: moving backgrounds pause while you play (the window is drawn without
// the GPU, so a constantly moving background under glass panels costs CPU the game wants)
const gameListener = Host.onEvent('MAIN->CLIENT::hud-state', (e) => {
  document.documentElement.classList.toggle('lg-game-active', e.playing)
})
onUnmounted(() => { gameListener.abort() })
import WidgetSetupGuide from '../setup/WidgetSetupGuide.vue'
import WhatsNew from '../whats-new/WhatsNew.vue'
import { desktopSetupShown } from '../setup/setup-state'
import { AppConfig } from '@/web/Config'
import { autoTourWanted, tourOpen } from '../onboarding/tour-state'
import { guidedTour } from '../learn/tour-store'
const OnboardingTour = defineAsyncComponent(() => import('../onboarding/OnboardingTour.vue'))
const GuidedTour = defineAsyncComponent(() => import('../learn/GuidedTour.vue'))
// Friends tab brings Build sharing (GitHub sync): loaded when the tab opens
const FriendsBody = defineAsyncComponent(() => import('./FriendsBody.vue'))
import { useLeagues } from '@/web/background/Leagues'
import { usePoeninja } from '@/web/background/Prices'

document.documentElement.classList.add('desktop')
// leagues and poe.ninja prices, like the overlay loads them (market history)
usePoeninja()
useLeagues().load()

// the window's tabs (and their sub-tabs): tabs.ts
type View = ViewKey

const VIEW_KEY = 'deathloom.desktop-view.v1'
function loadView (): View {
  try {
    const v = readWindowKey(VIEW_KEY)
    // the Trade site tab was called 'trade' too: a window left there opens on Trade → Trade site
    if (v === 'trade' && !hasSavedSub('trade')) setSub('trade', 'site')
    // old tab names (before 1.0.30, and before the 27 Nov 2026 layout) keep your place
    const r = v ? resolveView(v, isView) : null
    if (r?.sub) setSub(r.view, r.sub)
    return r ? r.view as View : 'overview'
  } catch { return 'overview' }
}
// new-player mode (22 Dec 2026): with Learning mode on, the window opens on Learn → Start here
function startView (): View {
  if (learningState.value.on && !IS_DESKTOP2) { setSub('learn', 'start'); return 'learn' as View }
  return loadView()
}
const view = ref<View>(startView())
// Deathloom fork: Report a bug / Suggest a feature dialog
const feedback = ref<'bug' | 'idea' | null>(null)
// a panel's hotkey asked for its tab (panel not shown in the overlay)
function isView (v: string) { return VIEWS.some(x => x.key === v) }
function viewFromHotkey (v: string) {
  // Jump to anything from over the game: 'view/sub', 'settings/<page>', 'tool/<id>'
  if (v.includes('/')) { goTo(v); return }
  const r0 = resolveView(v, isView)
  if (!r0) return
  const r = movedSubTab(r0.view, r0.sub)
  if (r.sub) setSub(r.view, r.sub)
  setView(r.view as View)
}
// wave S1: "?" opens this tab's (and sub-tab's) part of Help; Help's links open a tab
// UI review 13 Dec 2026: the sub-tab actually shown (a saved one hidden in this game is not)
function helpHere () {
  const sub = shownSub(view.value)
  const known = sub && allSubTabs(view.value).some(t => t.id === sub)
  openHelpFor(known ? `${view.value}/${sub}` : view.value)
}
// 4 Dec 2026: Jump to anything (palette-index.ts); its key works while this window has focus
const paletteOpen = ref(false)
const paletteKey = computed(() => {
  const k = AppConfig().pob?.paletteKey
  return k === undefined ? DEFAULT_PALETTE_KEY : k
})
// layout review 22 Dec 2026 (step 3): the bell (Recent alerts)
const bellOpen = ref(false)
function onBellKey (e: KeyboardEvent) { if (e.key === 'Escape' && bellOpen.value) bellOpen.value = false }
window.addEventListener('keydown', onBellKey)
onUnmounted(() => { window.removeEventListener('keydown', onBellKey) })
function goTo (go0: string) {
  // an old place (Reference → …) first goes where it is now; Recent alerts opens the bell
  const [t0, s0] = go0.split('/')
  const moved = s0 && !['settings', 'tool', 'do'].includes(t0) ? movedSubTab(t0, s0) : { view: t0, sub: s0 }
  if (moved.view === 'alerts') { bellOpen.value = true; return }
  const go = moved.sub ? `${moved.view}/${moved.sub}` : moved.view
  const r = routeOf(go)
  if (!r) return
  // UI review 13 Dec 2026: commands in Jump to anything
  if (r.action === 'alerts') { bellOpen.value = true; return }
  if (r.action === 'learning') { const on = !learningState.value.on; setLearningOn(on); if (on) { setSub('learn', 'start'); setView('learn' as View) } return }
  if (r.action === 'reset-tips') { resetHints(); return }
  if (r.action === 'tour') { if (!IS_DESKTOP2) tourOpen.value = true; return }
  if (r.helpKey) { openHelpFor(r.helpKey); return }
  if (r.settingsPage) settingsPageRequest.value = r.settingsPage
  const m = movedSubTab(r.view, r.sub)
  if (m.sub) setSub(m.view, m.sub)
  setView(m.view as View)
}
function onPaletteKey (e: KeyboardEvent) {
  if (e.repeat || !keyMatches(paletteKey.value, e)) return
  // recording a hotkey in Settings: that field gets the key
  if ((e.target as HTMLElement | null)?.classList?.contains('hk-input')) return
  e.preventDefault()
  paletteOpen.value = !paletteOpen.value
}
window.addEventListener('keydown', onPaletteKey)
onUnmounted(() => { window.removeEventListener('keydown', onPaletteKey) })
// 100 ideas #70, #84: Ctrl+1–9 / Ctrl+Tab pick a sub-tab of the open tab; ? lists the window's keys
const keysHelpOpen = ref(false)
const keysHelp = computed(() => windowKeys(paletteKey.value || null))
function onWindowKey (e: KeyboardEvent) {
  if (e.repeat) return
  const target = e.target as HTMLElement | null
  if (target?.classList?.contains('hk-input')) return
  if (keysHelpOpen.value && e.key === 'Escape') { keysHelpOpen.value = false; e.preventDefault(); return }
  if (isHelpKey(e, isTypingTarget(target as unknown as { tagName?: string, isContentEditable?: boolean, type?: string }))) { keysHelpOpen.value = !keysHelpOpen.value; e.preventDefault(); return }
  const ids = subTabsFor(view.value, AppConfig().game === 'poe2' ? 'poe2' : 'poe1').map(t => t.id)
  const next = subForKey(ids, shownSub(view.value), e)
  if (next) { setSub(view.value, next); e.preventDefault() }
}
window.addEventListener('keydown', onWindowKey)
onUnmounted(() => { window.removeEventListener('keydown', onWindowKey) })
watch(viewRequest, (v) => {
  if (!v) return
  viewRequest.value = null
  const [top, sub] = v.split('/')
  const m = sub ? movedSubTab(top, sub) : { view: top, sub }
  if (m.view === 'alerts') { bellOpen.value = true; return }
  if (m.sub && isView(m.view)) {
    setSub(m.view, m.sub)
    setView(m.view as View)
  } else viewFromHotkey(top)
})
const askedView = new URLSearchParams(window.location.search).get('view')
if (askedView) viewFromHotkey(askedView)
// hotkeys, Help and Lab buttons go to window 1 (the main hub)
// 100 ideas #76: window 2 takes only the views sent to it ("Open in window 2")
Host.onEvent('MAIN->CLIENT::desktop-view', (e) => { if (viewForThisWindow(e.window, IS_DESKTOP2)) viewFromHotkey(e.view) })
function setView (v: View) {
  // PoE1-only tab while PoE2 is the active game: All instead (saved tab kept)
  if (isPoe2() && POE1_ONLY_VIEWS.has(v)) { view.value = 'overview'; return }
  view.value = v
  try { localStorage.setItem(windowKey(VIEW_KEY), v) } catch {}
}
// Deathloom fork (wave 6): PoE1-only tabs are hidden while PoE2 is the active game
const shownViews = computed(() => isPoe2() ? VIEWS.filter(v => !POE1_ONLY_VIEWS.has(v.key)) : VIEWS)
// layout review 22 Dec 2026 (step 6): the tab row; Learn and Settings sit on the right as buttons
const RIGHT_VIEWS = new Set(['learn', 'settings'])
// new-player mode (22 Dec 2026): Learning mode puts Learn first in the row (and off the right side)
const learnView = VIEWS.find(v => v.key === 'learn')!
// 100 ideas #50: tabs that wait for the first map while Learning mode is on (read every minute)
const learnClock = useNow(60_000)
const waitingTabs = computed(() => tabsWaiting(learningState.value, readStartFacts(learnClock.value).maps))
const waitingNames = computed(() => VIEWS.filter(v => waitingTabs.value.includes(v.key)).map(v => v.label).join(', '))
const tabViews = computed(() => orderTabs(shownViews.value.filter(v => !RIGHT_VIEWS.has(v.key) && !waitingTabs.value.includes(v.key)), learningState.value.on, learnView))
const settingsView = VIEWS.find(v => v.key === 'settings')!
const poe2 = computed(() => isPoe2())
const game = computed(() => poe2.value ? 'poe2' as const : 'poe1' as const)
watch(() => isPoe2(), (nowPoe2) => {
  if (nowPoe2 && POE1_ONLY_VIEWS.has(view.value)) view.value = 'overview'
  else if (!nowPoe2 && view.value === 'overview') {
    // back on PoE1: the tab you had saved
    const saved = loadView()
    if (saved !== 'overview') view.value = saved
  }
}, { immediate: true })
// backlog #43: local-only counts of the tabs you open (Settings → Your tab use)
onUnmounted(trackTabUse(() => view.value, currentSub, () => isPoe2() ? 'poe2' : 'poe1'))
watch(view, (v) => {
  const label = VIEWS.find(x => x.key === v)?.label
  const name = IS_DESKTOP2 ? 'Orbhoarder (2)' : 'Orbhoarder'
  document.title = v === 'overview' ? name : `${name} · ${label}`
}, { immediate: true })

// Deathloom fork (Q27): new install: the tour opens once the setup guide closes
if (!IS_DESKTOP2 && autoTourWanted(AppConfig().pob?.setupDone)) {
  const stop = watch(desktopSetupShown, (shown) => {
    if (shown) return
    stop()
    tourOpen.value = true
  })
}

// Trade site tab: mounted the first time it's shown, then kept
const tradeOpened = ref(view.value === 'trade' || tradeTabRequest.value > 0)
if (tradeTabRequest.value > 0) { setSub('trade', 'site'); view.value = 'trade' }
watch(view, (v) => { if (v === 'trade') tradeOpened.value = true })
// idea 26: dots on tabs that gained something in this update, cleared on visit
const nf = useNewFeatures(() => Host.version.value)
watch(view, (v) => { nf.markSeen(v) }, { immediate: true })
watch(tradeTabRequest, () => { setSub('trade', 'site'); setView('trade') })
// Levelling tab: same, mounted the first time it's shown
const levellingOpened = ref(view.value === 'levelling')
watch(view, (v) => { if (v === 'levelling') levellingOpened.value = true })

// Web tab: same, mounted the first time it's shown
// layout review 22 Dec 2026 (step 4): poe.ninja is a Market sub-tab
const marketNinja = computed(() => view.value === 'market' && shownSub('market') === 'ninja')
const marketSubs = computed(() => subTabsFor('market', game.value))
const webOpened = ref(marketNinja.value)
watch(marketNinja, (v) => { if (v) webOpened.value = true })

// in game or not (from the HUD state main sends to every window)
const playing = ref<boolean | null>(null)
Host.onEvent('MAIN->CLIENT::hud-state', (e) => { playing.value = e.playing })
// All tab: Edit layout mode (left when you switch tabs)
const editLayout = ref(false)
// All tab: Levelling / Mapping layout follows the game (Auto)
onUnmounted(useLayoutPhase())
watch(view, (v) => { if (v !== 'overview') editLayout.value = false })
const marketEl = ref<HTMLElement>()
const market = useSplit('market', [0.5, 0.5])

// downloaded update ready to install (main broadcasts the updater state)
const readyVersion = computed(() => Host.updateInfo.value.state === 'update-downloaded' ? Host.updateInfo.value.version : null)
const dismissed = ref<string | null>(null)
function installUpdate () {
  Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'update-and-restart' } })
}

// AFK from the game log (": AFK mode is now ON")
const session = ref(loadSession())
const onSession = (e: StorageEvent) => { if (e.key === gameKey(SESSION_KEY)) session.value = loadSession() }
window.addEventListener('storage', onSession)
onUnmounted(() => { window.removeEventListener('storage', onSession) })
// UI review 13 Dec 2026: which game the window follows ("In game: PoE2")
const status = computed(() => {
  if (playing.value == null) return ''
  const g = poe2.value ? 'PoE2' : 'PoE1'
  return playing.value ? `In game: ${g}${session.value.afk ? ' · AFK' : ''}` : `Not playing (${g})`
})
const playingHelp = 'Panels update live from the game (Client.txt). Clicking here takes focus away from the game. Not affiliated with or endorsed by Grinding Gear Games.'
</script>

<style>
html.desktop, html.desktop body {
  /* Deathloom fork: Settings → Appearance (window background) */
  background-color: var(--window-bg, #1a202c);
  background-image: var(--window-bg-image, none);
  /* theme decorations repeat small tiles; pictures cover */
  background-size: var(--window-bg-size, cover);
  background-position: center;
  background-attachment: fixed;
}
html.desktop #app {
  justify-content: flex-start;
}
/* thin scrollbar when the tabs don't fit (narrow window) */
.desktop-topbar::-webkit-scrollbar { height: 4px; }
.desktop-root .widget-default-style {
  max-height: none;
}
</style>
