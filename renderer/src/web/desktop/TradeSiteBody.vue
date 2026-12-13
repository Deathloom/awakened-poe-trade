<template>
  <!-- Deathloom fork: the official trade site in the Orbhoarder window.
       Its own session: sign in on GGG's own page; Orbhoarder never sees your
       login and never clicks or types on the page for you. -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800">
    <div class="flex items-center gap-x-1 px-2 py-1 border-b border-gray-700 shrink-0 text-sm">
      <site-nav-buttons :view="view" :can-back="canBack" :can-forward="canForward" />
      <button class="px-2 rounded hover:bg-gray-700" :title="`Trade search for ${league || 'your league'}`" :aria-label="`Trade search for ${league || 'your league'}`" @click="go(home)"><i class="fas fa-home" /></button>
      <button class="px-2 rounded hover:bg-gray-700" title="Bulk item exchange" aria-label="Bulk item exchange" @click="go(exchange)"><i class="fas fa-exchange-alt" /></button>
      <!-- Deathloom fork (W14): saved searches -->
      <button class="px-2 rounded hover:bg-gray-700" :class="{ 'text-yellow-300': savedOpen || isSaved }" title="Saved searches: name this search, open a saved one" aria-label="Saved searches" @click="savedOpen = !savedOpen"><i class="fas fa-star" /></button>
      <!-- UI review 13 Dec 2026: whose trade site this is (it follows the active game) -->
      <GameTag :game="siteGame" class="ml-1" />
      <div class="flex-1 min-w-0 truncate px-2 text-gray-400" :title="url">{{ shortUrl }}</div>
      <i v-if="loading" class="fas fa-circle-notch fa-spin text-gray-500" />
      <button class="px-2 rounded hover:bg-gray-700" title="Open this page in your browser" aria-label="Open this page in your browser" @click="openExternal"><i class="fas fa-external-link-alt" /></button>
    </div>
    <div v-if="savedOpen" class="px-2 py-1 border-b border-gray-700 bg-gray-900 shrink-0 text-sm space-y-1">
      <div v-if="canSave" class="flex items-center gap-1">
        <input v-model="saveName" maxlength="60" class="flex-1 min-w-0 rounded bg-gray-800 px-1" placeholder="Name this search (e.g. Life rings under 1 div)" @keydown.enter="saveCurrent">
        <button class="ui-btn" @click="saveCurrent">{{ isSaved ? 'Rename' : 'Save' }}</button>
      </div>
      <div v-else class="text-xs text-gray-500">Run a search (or open a bulk exchange) to save it here.</div>
      <div v-for="s of saved" :key="s.url" class="flex items-center gap-1">
        <button class="flex-1 min-w-0 truncate text-left hover:text-yellow-300" :class="{ 'text-yellow-300': s.url === currentLink }" :title="s.url" @click="go(s.url)">
          {{ s.name }} <span class="text-xs text-gray-500">{{ s.league }}</span></button>
        <button class="px-1 text-gray-500 hover:text-gray-200" title="Remove this saved search" aria-label="Remove this saved search" @click="removeSaved(s.url)"><i class="fas fa-times" /></button>
      </div>
      <div v-if="!saved.length" class="text-xs text-gray-500">No saved searches yet (kept on this PC, per game).</div>
    </div>
    <div class="px-3 py-0.5 text-xs text-gray-500 bg-gray-900 shrink-0">
      GGG's own trade site, signed in separately from your browser. Orbhoarder never sees your login.
      "Whisper" and "Travel to Hideout" are GGG's own buttons here. Not affiliated with Grinding Gear Games.
    </div>
    <webview ref="webviewEl" class="flex-1 min-h-0" :partition="PARTITION" :src="initial" allowpopups />
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig } from '@/web/Config'
import { tradeTabUrl, tradeSitePages, tradeSiteGame, parseTradeLink } from './trade-tab'
import { gameKey } from '../game-storage'
import { addSavedTrade, loadSavedTrades, storeSavedTrades, TRADE_SAVED_KEY } from './trade-saved'
import { useSiteView } from './site-view'
import SiteNavButtons from './SiteNavButtons.vue'
import GameTag from '../ui/GameTag.vue'

// must match main/src/windowing/trade-tab.ts (main refuses any other partition)
const PARTITION = 'persist:loot-goblin-trade-site'

const leagues = useLeagues()
const league = computed(() => leagues.selectedId.value ?? '')
// Deathloom fork (PoE2 parity P1): PoE2 mode uses the trade2 site
const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
const pages = computed(() => tradeSitePages(game.value, league.value))
const home = computed(() => league.value ? pages.value.search : pages.value.root)
const exchange = computed(() => league.value ? pages.value.exchange : pages.value.root)

// first page: what the overlay asked for, else the league's search page
const initial = tradeTabUrl.value ?? home.value
tradeTabUrl.value = undefined

const { webviewEl, ready, view, url, loading, canBack, canForward, go, openExternal } = useSiteView(initial, () => {
  // a page asked for before the tab finished loading
  if (tradeTabUrl.value) { const to = tradeTabUrl.value; tradeTabUrl.value = undefined; go(to) }
})
// the game of the trade site page shown (trade or trade2), else the active game
const siteGame = computed(() => tradeSiteGame(url.value) ?? game.value)
const shortUrl = computed(() => url.value.replace(/^https:\/\/(www\.)?/, '').replace(/\?q=.*/, '?q=…'))

// ---- W14: saved searches (per game) ----
const savedOpen = ref(false)
const saved = shallowRef(loadSavedTrades())
const saveName = ref('')
const currentLink = computed(() => parseTradeLink(url.value)?.url)
const canSave = computed(() => currentLink.value != null)
const isSaved = computed(() => saved.value.some(s => s.url === currentLink.value))
function saveCurrent () {
  const next = addSavedTrade(loadSavedTrades(), saveName.value, url.value)
  if (!next) return
  saved.value = next
  storeSavedTrades(next)
  saveName.value = ''
}
function removeSaved (u: string) {
  const next = loadSavedTrades().filter(s => s.url !== u)
  saved.value = next
  storeSavedTrades(next)
}
watch(game, () => { saved.value = loadSavedTrades() })
const onSavedStorage = (e: StorageEvent) => { if (e.key === gameKey(TRADE_SAVED_KEY)) saved.value = loadSavedTrades() }
window.addEventListener('storage', onSavedStorage)
onUnmounted(() => window.removeEventListener('storage', onSavedStorage))

// asked for while the tab is open (overlay → main → here, or this window)
watch(tradeTabUrl, (to) => {
  if (!to) return
  if (ready.value) {
    tradeTabUrl.value = undefined
    go(to)
  }
})

// game switched while the tab shows the other game's trade site: go to this game's search
watch(home, (to) => {
  const at = tradeSiteGame(url.value)
  if (at && at !== game.value) go(to)
})
</script>
