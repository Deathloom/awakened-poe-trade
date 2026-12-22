<template>
  <!-- Deathloom fork (100 ideas #1, #10): your price checks and the trade searches you opened -->
  <div class="h-full min-h-0 overflow-y-auto p-1 text-sm">
    <div class="rounded bg-gray-900 p-1 mb-1">
      <div class="flex items-center gap-2 mb-1">
        <span class="lg-head"><i class="fas fa-search-dollar mr-1 text-gray-500" />Trade searches you opened</span>
        <span class="text-gray-500 text-xs">last {{ MAX_SEARCHES }}</span>
        <button v-if="searches.length" class="ui-btn ui-btn-quiet ml-auto text-xs" title="Forget these searches (this PC)" @click="clearSearches">Clear</button>
      </div>
      <div v-if="!searches.length" class="text-gray-500 text-xs">None yet. The Trade button on a price check opens the trade site; each search you open lands here.</div>
      <div v-for="s of searches" :key="s.url" class="flex items-center gap-2 text-xs py-0.5 border-t border-gray-800 first:border-t-0">
        <span class="flex-1 min-w-0 truncate" :title="s.url">{{ s.label }}</span>
        <span class="text-gray-500">{{ s.at ? ago(s.at, now) : '' }}</span>
        <button class="ui-btn ui-btn-quiet px-1 py-0" title="Open this search on the trade site again" @click="openSearch(s.url)"><i class="fas fa-external-link-alt mr-1" />Open</button>
      </div>
    </div>
    <div class="rounded bg-gray-900 p-1">
      <div class="flex items-center gap-2 mb-1">
        <span class="lg-head"><i class="fas fa-history mr-1 text-gray-500" />Price checks</span>
        <span class="text-gray-500 text-xs">{{ rows.length }} item{{ rows.length === 1 ? '' : 's' }}</span>
        <input v-model="q" class="ml-auto w-48 px-1.5 py-0.5 rounded bg-gray-800 border border-gray-700 text-xs" placeholder="Search name or price" aria-label="Search your price checks">
      </div>
      <div v-if="!rows.length" class="text-gray-500 text-xs">{{ q ? 'Nothing matches.' : 'No price checks yet. Each item you price check lands here with what its price line said (the newest 300).' }}</div>
      <div v-for="r of shown" :key="r.key" class="flex items-baseline gap-2 text-xs py-0.5 border-t border-gray-800 first:border-t-0">
        <span class="flex-1 min-w-0 truncate">{{ r.name }} <span class="text-gray-500">{{ r.rarity }}</span></span>
        <span class="text-gray-200 shrink-0">{{ r.text }}</span>
        <span class="text-gray-500 w-20 text-right shrink-0">{{ ago(r.at, now) }}</span>
      </div>
      <button v-if="rows.length > shown.length" class="ui-btn ui-btn-quiet text-xs mt-1" @click="limit += 100">Show more ({{ rows.length - shown.length }})</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { gameKey } from '../game-storage'
import { useNow } from '@/web/ui/use-now'
import { loadMemos, ago, LAST_CHECKED_KEY } from '../price-check/trade/last-checked'
import { checkRows, parseSearches, isTradeSearchUrl, TRADE_SEARCHES_KEY, MAX_SEARCHES, type TradeSearch } from '../price-check/trade/check-history'
import { openTradeLink } from '../desktop/trade-tab'

const now = useNow(60_000)
const q = ref('')
const limit = ref(100)
const memos = ref(loadMemos())
const searches = ref<TradeSearch[]>(parseSearches(localStorage.getItem(gameKey(TRADE_SEARCHES_KEY))))
function reload () {
  memos.value = loadMemos()
  searches.value = parseSearches(localStorage.getItem(gameKey(TRADE_SEARCHES_KEY)))
}
const onStorage = (e: StorageEvent) => { if (e.key === gameKey(LAST_CHECKED_KEY) || e.key === gameKey(TRADE_SEARCHES_KEY)) reload() }
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener('storage', onStorage) })
watch(() => AppConfig().game, reload)

const rows = computed(() => checkRows(memos.value, q.value))
const shown = computed(() => rows.value.slice(0, limit.value))
watch(q, () => { limit.value = 100 })

function openSearch (url: string) {
  if (isTradeSearchUrl(url)) openTradeLink(url)
}
function clearSearches () {
  searches.value = []
  try { localStorage.removeItem(gameKey(TRADE_SEARCHES_KEY)) } catch {}
}
</script>
