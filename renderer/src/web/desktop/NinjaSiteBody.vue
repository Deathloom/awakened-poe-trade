<template>
  <!-- Deathloom fork: poe.ninja in the Orbhoarder window (Web tab): stash
       tracker, builds, economy. Its own session: you sign in to poe.ninja here
       (through GGG's own sign-in page). Orbhoarder never reads the page, its
       cookies or your stash (GGG rules). Links to other sites open in your browser. -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800">
    <div class="flex items-center gap-x-1 px-2 py-1 border-b border-gray-700 shrink-0 text-sm">
      <button class="px-2 rounded hover:bg-gray-700 disabled:opacity-40" :disabled="!canBack" title="Back" @click="view?.goBack()"><i class="fas fa-arrow-left" /></button>
      <button class="px-2 rounded hover:bg-gray-700 disabled:opacity-40" :disabled="!canForward" title="Forward" @click="view?.goForward()"><i class="fas fa-arrow-right" /></button>
      <button class="px-2 rounded hover:bg-gray-700" title="Reload" @click="view?.reload()"><i class="fas fa-redo" /></button>
      <button v-for="l of links" :key="l.id" class="px-2 rounded hover:bg-gray-700 whitespace-nowrap"
        :class="current === l.id ? 'text-blue-200' : 'text-gray-300'" :title="l.title" @click="go(l.url)">
        <i class="fas mr-1" :class="l.icon" />{{ l.label }}</button>
      <div class="flex-1 min-w-0 truncate px-2 text-gray-400" :title="url">{{ shortUrl }}</div>
      <i v-if="loading" class="fas fa-circle-notch fa-spin text-gray-500" />
      <button class="px-2 rounded hover:bg-gray-700" title="Open this page in your browser" @click="openExternal"><i class="fas fa-external-link-alt" /></button>
    </div>
    <div class="px-3 py-0.5 text-xs text-gray-500 bg-gray-900 shrink-0">
      poe.ninja as-is (community site, not part of Orbhoarder), signed in separately from your browser.
      Orbhoarder never sees the page or your stash. Links to other sites open in your browser.
    </div>
    <webview ref="webviewEl" class="flex-1 min-h-0" :partition="PARTITION" :src="initial" allowpopups />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { ninjaHome, ninjaLinks, ninjaPageGame } from './ninja-links'

// must match main/src/windowing/trade-tab.ts (main refuses any other partition)
const PARTITION = 'persist:loot-goblin-poe-ninja'

interface WebviewTag extends HTMLElement {
  getURL: () => string
  loadURL: (url: string) => Promise<void>
  canGoBack: () => boolean
  canGoForward: () => boolean
  goBack: () => void
  goForward: () => void
  reload: () => void
}

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
const links = computed(() => ninjaLinks(game.value))
const initial = ninjaHome(game.value)

const webviewEl = shallowRef<WebviewTag>()
const ready = ref(false)
const view = computed(() => ready.value ? webviewEl.value : undefined)
const url = ref(initial)
const loading = ref(false)
const canBack = ref(false)
const canForward = ref(false)
const shortUrl = computed(() => url.value.replace(/^https:\/\/(www\.)?/, '').replace(/\?.*/, ''))
const current = computed(() => links.value.find(l => url.value === l.url || url.value.startsWith(l.url + '/'))?.id)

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

function openExternal () {
  window.open(url.value)
}

// switching game: a page for the other game moves to this game's first link
watch(game, (g) => {
  const pg = ninjaPageGame(url.value)
  if (pg && pg !== g) go(ninjaHome(g))
})

onMounted(() => {
  const w = webviewEl.value!
  w.addEventListener('dom-ready', () => { ready.value = true; refresh() }, { once: true })
  w.addEventListener('did-start-loading', () => { loading.value = true })
  w.addEventListener('did-stop-loading', () => { loading.value = false; refresh() })
  w.addEventListener('did-navigate', refresh)
  w.addEventListener('did-navigate-in-page', refresh)
})
</script>
