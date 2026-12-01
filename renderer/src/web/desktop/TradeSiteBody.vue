<template>
  <!-- Deathloom fork: the official trade site in the Orbhoarder window.
       Its own session: sign in on GGG's own page; Orbhoarder never sees your
       login and never clicks or types on the page for you. -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800">
    <div class="flex items-center gap-x-1 px-2 py-1 border-b border-gray-700 shrink-0 text-sm">
      <button class="px-2 rounded hover:bg-gray-700 disabled:opacity-40" :disabled="!canBack" title="Back" @click="view?.goBack()"><i class="fas fa-arrow-left" /></button>
      <button class="px-2 rounded hover:bg-gray-700 disabled:opacity-40" :disabled="!canForward" title="Forward" @click="view?.goForward()"><i class="fas fa-arrow-right" /></button>
      <button class="px-2 rounded hover:bg-gray-700" title="Reload" @click="view?.reload()"><i class="fas fa-redo" /></button>
      <button class="px-2 rounded hover:bg-gray-700" :title="`Trade search for ${league || 'your league'}`" @click="go(home)"><i class="fas fa-home" /></button>
      <button class="px-2 rounded hover:bg-gray-700" title="Bulk item exchange" @click="go(exchange)"><i class="fas fa-exchange-alt" /></button>
      <!-- Deathloom fork (W14): saved searches -->
      <button class="px-2 rounded hover:bg-gray-700" :class="{ 'text-yellow-300': savedOpen || isSaved }" title="Saved searches: name this search, open a saved one" @click="savedOpen = !savedOpen"><i class="fas fa-star" /></button>
      <div class="flex-1 min-w-0 truncate px-2 text-gray-400" :title="url">{{ shortUrl }}</div>
      <i v-if="loading" class="fas fa-circle-notch fa-spin text-gray-500" />
      <button class="px-2 rounded hover:bg-gray-700" title="Open this page in your browser" @click="openExternal"><i class="fas fa-external-link-alt" /></button>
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
        <button class="px-1 text-gray-500 hover:text-gray-200" title="Remove" @click="removeSaved(s.url)"><i class="fas fa-times" /></button>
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
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig } from '@/web/Config'
import { tradeTabUrl, tradeSitePages, tradeSiteGame, parseTradeLink } from './trade-tab'
import { gameKey } from '../game-storage'
import { addSavedTrade, loadSavedTrades, storeSavedTrades, TRADE_SAVED_KEY } from './trade-saved'

// must match main/src/windowing/trade-tab.ts (main refuses any other partition)
const PARTITION = 'persist:loot-goblin-trade-site'

interface WebviewTag extends HTMLElement {
  src: string
  getURL: () => string
  loadURL: (url: string) => Promise<void>
  canGoBack: () => boolean
  canGoForward: () => boolean
  goBack: () => void
  goForward: () => void
  reload: () => void
}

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

const webviewEl = shallowRef<WebviewTag>()
const view = computed(() => ready.value ? webviewEl.value : undefined)
const ready = ref(false)
const url = ref(initial)
const loading = ref(false)
const canBack = ref(false)
const canForward = ref(false)
const shortUrl = computed(() => url.value.replace(/^https:\/\/(www\.)?/, '').replace(/\?q=.*/, '?q=…'))

function refresh () {
  const w = webviewEl.value
  if (!w || !ready.value) return
  url.value = w.getURL()
  canBack.value = w.canGoBack()
  canForward.value = w.canGoForward()
}

function go (to: string) {
  if (!ready.value) return
  webviewEl.value?.loadURL(to).catch(() => {})
}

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

function openExternal () {
  window.open(url.value)
}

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

onMounted(() => {
  const w = webviewEl.value!
  w.addEventListener('dom-ready', () => {
    ready.value = true
    refresh()
    // a page asked for before the tab finished loading
    if (tradeTabUrl.value) { const to = tradeTabUrl.value; tradeTabUrl.value = undefined; go(to) }
  }, { once: true })
  w.addEventListener('did-start-loading', () => { loading.value = true })
  w.addEventListener('did-stop-loading', () => { loading.value = false; refresh() })
  w.addEventListener('did-navigate', refresh)
  w.addEventListener('did-navigate-in-page', refresh)
})
</script>
