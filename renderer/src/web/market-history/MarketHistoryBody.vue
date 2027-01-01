<template>
  <!-- Deathloom fork (body, used by the overlay widget and the desktop window): price trends for watched items (poe.ninja 7 days + points recorded by the overlay) -->
  <div class="widget-default-style flex flex-col text-gray-200 leading-tight text-sm" :style="fill ? { width: '100%', height: '100%' } : { width: '30rem', maxHeight: '80vh' }">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 py-1 bg-gray-900 rounded-t shrink-0">
      <span class="text-gray-500"><i class="fas fa-chart-line mr-1" />Market</span>
      <!-- Deathloom fork: Market overview is a tab here (was its own panel); 20 Nov: market tools tabs -->
      <!-- UI review 13 Dec 2026: the shared sub-tab bar (same look as every window tab) -->
      <SubTabBar :tabs="shownTabs" :active="curTab" :view="tabs === false ? 'market' : undefined" @pick="setTab($event as Tab)" />
      <div class="ml-auto flex items-center gap-x-2">
        <span class="text-xs text-gray-500">{{ league ?? 'no league' }}</span>
        <divine-chip />
      </div>
    </div>
    <div v-if="curTab === 'all'" class="flex-1 min-h-0" :style="fill ? {} : { height: '26rem' }"><MarketOverview /></div>
    <div v-else-if="curTab !== 'watched'" class="flex-1 min-h-0" :style="fill ? {} : { height: '26rem' }">
      <!-- PoE2 (parity P2): no PoB-PoE2 build to read yet, so Shopping is a list you fill in -->
      <market-sell v-if="curTab === 'shop' && poe2" key="buy" mode="buy" />
      <market-shopping v-else-if="curTab === 'shop'" />
      <market-sell v-else-if="curTab === 'sell'" key="sell" />
      <MarketChecked v-else-if="curTab === 'checked'" />
      <!-- layout review 22 Dec 2026 (step 4): from Profit; Bulk sell went to Trade (the panel keeps it) -->
      <MoneyToolsBody v-else-if="curTab === 'counter'" key="counter" :only="['counter']" label="Currency counter" icon="fa-calculator" />
      <MoneyToolsBody v-else-if="curTab === 'flips'" key="flips" :only="['gems', 'cards', 'dust']" label="Flips" icon="fa-exchange-alt" />
      <market-bulk v-else />
    </div>
    <div v-else class="overflow-y-auto min-h-0 p-1">
      <price-alerts-summary />
      <!-- 1 Jan 2027: how watched prices show (Automatic: divines from 1 divine up) -->
      <div v-if="items.length" class="flex items-center gap-x-2 px-1 pb-1 text-xs text-gray-400">
        <span>Prices in</span>
        <button class="ui-btn ui-btn-quiet" :title="`Automatic shows divines from 1 divine up and ${unit.word} below; the other unit is always in the hover text. Click to change.`" @click="stepWatchCur">{{ watchCurrencyLabel(watchCur, unit.word) }}</button>
      </div>
      <div v-if="watchNotice" class="p-1 mb-1 rounded bg-red-900 text-red-100 text-xs">{{ watchNotice }}</div>
      <div v-if="!items.length" class="p-1 text-gray-500">
        Nothing watched yet. Press the <i class="far fa-star" /> next to an item in the market list<template v-if="!poe2">, or next to its poe.ninja price in a price check</template>.
      </div>
      <!-- 100 ideas #6: watched groups, each folds -->
      <template v-for="g of groups" :key="g.name">
      <button v-if="showGroupHeads" class="w-full flex items-center gap-x-2 px-1 py-0.5 text-xs text-gray-400 hover:text-gray-200" :aria-expanded="!g.folded" @click="toggleFold(g.name)">
        <i class="fas w-3" :class="g.folded ? 'fa-chevron-right' : 'fa-chevron-down'" />
        <span class="font-semibold">{{ g.label }}</span><span class="text-gray-500">{{ g.items.length }}</span>
      </button>
      <div v-for="w of (g.folded ? [] : g.items)" :key="w.key" class="rounded bg-gray-900 mb-1 p-1">
        <div class="flex items-center gap-x-2">
          <item-icon :icon="w.icon" :name="w.name" size="w-6 h-6" />
          <span class="truncate flex-1" :title="w.label">{{ w.label }}</span>
          <span v-if="w.now" class="text-yellow-300 shrink-0" :title="watchPrice(w.now.chaos, divineRate, watchCur, unit.short).title">{{ watchPrice(w.now.chaos, divineRate, watchCur, unit.short).text }}</span>
          <span v-else class="text-gray-600 shrink-0 text-xs">no price</span>
          <span v-if="w.change != null" class="text-xs shrink-0 w-12 text-right" :class="w.change >= 0 ? 'text-green-500' : 'text-red-400'">
            {{ w.change >= 0 ? '+' : '' }}{{ Math.round(w.change) }}%</span>
          <!-- Deathloom fork (review item 10): one alert type, one bell (price lines; "% move" is a shortcut in the form) -->
          <button class="ui-btn ui-btn-quiet shrink-0" :class="{ 'ui-btn-on': alertOpen === w.key || alertCount(w) > 0 }" :disabled="!w.now"
            :title="alertCount(w) ? `${alertCount(w)} price alert(s) on this item (click to see or change)` : 'Price alert: tell me when the price goes above / below a line, or moves by a %'"
            @click="toggleAlert(w.key)"><i class="fas fa-bell mr-1" />{{ alertCount(w) || 'Alert' }}</button>
          <ui-menu :items="rowMenu(w)" align-right title="More: compare leagues, open on poe.ninja, stop watching" button-class="ui-btn-quiet" />
        </div>
        <form v-if="newGroup === w.key" class="flex items-center gap-1 text-xs py-1" @submit.prevent="saveNewGroup(w.key)">
          <input v-model="newGroupName" class="flex-1 px-1.5 py-0.5 rounded bg-gray-800 border border-gray-700" maxlength="40" placeholder="New group name, e.g. Mapping" aria-label="New group name">
          <button class="ui-btn px-1 py-0" type="submit" :disabled="!newGroupName.trim()">Save</button>
          <button class="ui-btn ui-btn-quiet px-1 py-0" type="button" @click="newGroup = null">Cancel</button>
        </form>
        <price-alert-form v-if="alertOpen === w.key && w.now" :item="{ type: w.now.type, name: w.name, variant: w.variant, label: w.label }" :chaos="w.now.chaos" />
        <league-compare v-if="compareOpen === w.key && w.now" :type="w.now.type" :details-id="detailsIdOf(w.now.url)" />
        <div class="flex gap-x-2 items-end pt-1">
          <div class="flex-1">
            <div class="text-xs text-gray-500">poe.ninja, 7 days</div>
            <div class="h-10">
              <vue-apexcharts v-if="w.ninjaPoints.length > 1" type="area" height="40"
                :options="sparkOptions" :series="[{ data: w.ninjaPoints }]" />
            </div>
          </div>
          <div class="flex-1">
            <div class="text-xs text-gray-500">recorded{{ w.since ? ' since ' + w.since : '' }} ({{ w.points.length }})</div>
            <div class="h-10">
              <vue-apexcharts v-if="w.points.length > 1" type="line" height="40"
                :options="lineOptions" :series="[{ data: w.points.map(p => ({ x: p[0], y: p[1] })) }]" />
              <div v-else class="text-xs text-gray-600 pt-2">builds up while the overlay runs (about hourly)</div>
            </div>
          </div>
        </div>
      </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import ItemIcon from '@/web/ui/ItemIcon.vue'
import MarketOverview from './MarketOverview.vue'
import MarketShopping from './MarketShopping.vue'
import MarketSell from './MarketSell.vue'
import MarketBulk from './MarketBulk.vue'
import DivineChip from './DivineChip.vue'
import PriceAlertForm from './PriceAlertForm.vue'
import LeagueCompare from './LeagueCompare.vue'
import PriceAlertsSummary from './PriceAlertsSummary.vue'
import { usePriceAlerts, IS_OTHER_DEVICE } from './price-alerts-store'
import UiMenu, { type UiMenuItem } from '../ui/UiMenu.vue'
import { computed, onUnmounted, ref, watch } from 'vue'
import VueApexcharts from '../ui/LazyChart'
import { usePoeninja } from '@/web/background/Prices'
import MarketChecked from './MarketChecked.vue'
import { MARKET_TABS } from '../desktop/tabs'
import { LazyMoneyToolsBody as MoneyToolsBody } from '../ui/LazyBodies'
import { useSubTab } from '../desktop/view-route'
import SubTabBar from '../desktop/SubTabBar.vue'
import { AppConfig } from '@/web/Config'
import { coreUnitFor } from './core-unit'
import { useLeagues } from '@/web/background/Leagues'
import { watchlist, removeWatch, recordPrices, dropOldAlerts, watchNotice, setWatchGroup, type WatchedItem } from './watchlist'
import { watchPrice, parseWatchCurrency, nextWatchCurrency, watchCurrencyLabel, WATCH_CURRENCY_KEY, type WatchCurrency } from './watch-currency'
import { oldAlertMove, groupWatched, WATCH_GROUPS, WATCH_FOLDED_KEY } from './watchlist-store'
import { gameKey } from '../game-storage'

// active: the panel is on screen; fill: take the whole space (desktop window)
const props = defineProps<{ active?: boolean, fill?: boolean, tabs?: boolean }>()
const TAB_KEY = 'deathloom.market.tab.v1'
const TABS = MARKET_TABS
const poe2 = computed(() => AppConfig().game === 'poe2')
const PANEL_BULK = { id: 'bulk', label: 'Bulk sell', icon: 'fa-boxes', title: 'Bulk ratios: poe.ninja vs the Currency Exchange, copy a WTS line (also Trade → Bulk sell in the Orbhoarder window)' } as const
// Deathloom fork (layout review steps 3 and 5): Gems, Crafting and Farming moved to the
// Profit panel (Farming is on the window's Mapping tab too)
type Tab = typeof TABS[number]['id'] | 'bulk'
// the panel (overlay, in game, Dashboard) keeps its own choice
const tab = ref<Tab>((() => { try { const v = localStorage.getItem(TAB_KEY); return TABS.some(t => t.id === v) || v === 'bulk' ? v as Tab : 'watched' } catch { return 'watched' } })())
// UI review 13 Dec 2026: the window's Market tab (tabs false) uses the shared sub-tab
// (view-route.ts; the old choice moved over once), so Ctrl+K, Help links and the ? open it
const inWindow = computed(() => props.tabs === false)
const windowTab = useSubTab<Tab>('market', TABS.map(t => t.id), 'watched')
// the window's Market view shows All prices on the right, so that tab isn't listed there
// layout review 22 Dec 2026 (step 4): the panel keeps Bulk sell (in the window it is Trade →
// Bulk sell); PoE1-only Flips hide in PoE2
const shownTabs = computed(() => [...TABS.filter(t => (!inWindow.value || !('panelOnly' in t && t.panelOnly)) && !(poe2.value && 'poe1Only' in t && t.poe1Only)),
  ...(inWindow.value ? [] : [PANEL_BULK])])
const curTab = computed<Tab>(() => {
  const t: Tab = inWindow.value ? windowTab.value : tab.value
  return shownTabs.value.some(x => x.id === t) ? t : 'watched'
})
function setTab (t: Tab) {
  if (inWindow.value) { windowTab.value = t; return }
  tab.value = t
  try { localStorage.setItem(TAB_KEY, t) } catch {}
}
const { findPriceByQuery, queuePricesFetch, xchgRate } = usePoeninja()
// 1 Jan 2027: watch list currency (this PC; Automatic by default)
const divineRate = computed(() => xchgRate.value)
const watchCur = ref<WatchCurrency>((() => { try { return parseWatchCurrency(localStorage.getItem(WATCH_CURRENCY_KEY)) } catch { return 'auto' as const } })())
function stepWatchCur () {
  watchCur.value = nextWatchCurrency(watchCur.value)
  try { localStorage.setItem(WATCH_CURRENCY_KEY, watchCur.value) } catch {}
}
// Deathloom fork (PoE2 parity P2): PoE2 prices are in exalted
const unit = computed(() => coreUnitFor(AppConfig().game))
const leagues = useLeagues()
const league = computed(() => leagues.selectedId.value)

const items = computed(() => watchlist.value
  .filter(w => w.league === league.value)
  .map(w => {
    const now = findPriceByQuery({ ns: w.ns, name: w.name, variant: w.variant })
    const graph = (now?.graph ?? []).filter((p): p is number => p != null)
    // ninja's graph is % change per day; the last value is the 7-day change
    return {
      ...w,
      now,
      change: graph.length ? graph[graph.length - 1] : null,
      ninjaPoints: graph,
      since: w.points.length ? new Date(w.points[0][0]).toLocaleDateString() : ''
    }
  }))

function recordAll () {
  recordPrices(items.value.filter(w => w.now).map(w => ({ key: w.key, chaos: w.now!.chaos })))
}

// Keep prices fresh and record a point now and then while something is watched
const timer = setInterval(() => {
  if (watchlist.value.some(w => w.league === league.value)) {
    queuePricesFetch()
    recordAll()
  }
}, 10 * 60_000)
onUnmounted(() => { clearInterval(timer) })

watch(() => props.active, (active) => {
  if (active) { queuePricesFetch(); recordAll() }
}, { immediate: true })
// only when a watched item or its price changes (not on every list update)
watch(() => items.value.map(w => `${w.key}=${w.now?.chaos ?? ''}`).join('|'), recordAll)

// Deathloom fork (Q6): price alerts above / below a price (checked in main, sent to the phone)
const priceAlerts = usePriceAlerts()
const alertOpen = ref<string | null>(null)
function toggleAlert (key: string) { alertOpen.value = alertOpen.value === key ? null : key }
function alertCount (w: WatchedItem & { now: { type: string } | null }) {
  return priceAlerts.rulesFor(w.league, w.now?.type, w.name, w.variant).length
}

// Deathloom fork (review item 10): the old % alerts (kept in the watchlist, only
// checked while this panel was open) become price alerts in main, once per item,
// as soon as its poe.ninja type is known. Only on the PC (a phone can't add).
const FULL_NOTICE = 'Your old % alerts couldn\'t move to price alerts'
function moveOldAlerts () {
  if (IS_OTHER_DEVICE || !priceAlerts.loaded.value) return
  const typeOf = new Map(items.value.map(w => [w.key, w.now?.type]))
  const plan = oldAlertMove(watchlist.value, w => typeOf.get(w.key), priceAlerts.state.value.rules, poe2.value ? 'poe2' : 'poe1')
  if (plan.full) {
    watchNotice.value = `${FULL_NOTICE}: that would be more than the price alert limit. Remove a few in Price alerts and they move over.`
    return
  }
  if (watchNotice.value.startsWith(FULL_NOTICE)) watchNotice.value = ''
  if (!plan.moves.length) return
  const dropped = dropOldAlerts(plan.moves.map(m => m.key))
  for (const m of plan.moves) {
    if (dropped.includes(m.key)) for (const input of m.inputs) priceAlerts.add(input)
  }
}
// (again when price alerts are removed: room for ones that didn't fit)
watch(() => `${priceAlerts.loaded.value}|${priceAlerts.state.value.rules.length}|${items.value.map(w => w.alert ? `${w.key}=${w.now?.type ?? ''}` : '').join('|')}`, moveOldAlerts, { immediate: true })

function open (url: string) { window.open(url) }
// Deathloom fork (backlog #32): league compare under a watched row
const compareOpen = ref<string | null>(null)
function detailsIdOf (url: string) { return url.split('/').pop() ?? '' }
// 100 ideas #6: watched groups
const folded = ref<string[]>([])
function loadFolded () {
  try { const v = JSON.parse(localStorage.getItem(gameKey(WATCH_FOLDED_KEY)) ?? '[]'); folded.value = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 50) : [] } catch { folded.value = [] }
}
loadFolded()
watch(() => AppConfig().game, loadFolded)
function toggleFold (name: string) {
  folded.value = folded.value.includes(name) ? folded.value.filter(n => n !== name) : [...folded.value, name]
  try { localStorage.setItem(gameKey(WATCH_FOLDED_KEY), JSON.stringify(folded.value)) } catch {}
}
const groups = computed(() => groupWatched(items.value, folded.value))
const showGroupHeads = computed(() => groups.value.length > 1 || groups.value.some(g => g.name !== ''))
const groupNames = computed(() => [...new Set([...WATCH_GROUPS, ...watchlist.value.map(w => w.group).filter((g): g is string => !!g)])])
// the row whose "new group" box is open
const newGroup = ref<string | null>(null)
const newGroupName = ref('')
function askGroup (key: string) { newGroup.value = key; newGroupName.value = '' }
function saveNewGroup (key: string) {
  if (newGroupName.value.trim()) setWatchGroup(key, newGroupName.value)
  newGroup.value = null
}

function rowMenu (w: { key: string, now: { url: string } | null, group?: string }): UiMenuItem[] {
  return [
    ...groupNames.value.map((g): UiMenuItem => ({ label: `Group: ${g}`, icon: 'fas fa-folder', checked: w.group === g, action: () => { setWatchGroup(w.key, w.group === g ? undefined : g) } })),
    { label: 'Group: new…', icon: 'fas fa-folder-plus', action: () => { askGroup(w.key) } },
    ...(w.group ? [{ label: 'No group', icon: 'fas fa-folder-minus', action: () => { setWatchGroup(w.key, undefined) } } as UiMenuItem] : []),
    { divider: true },
    { label: 'Compare with past leagues', icon: 'fas fa-history', disabled: !w.now, hint: 'This league\'s day N price against past leagues on their day N (poe.ninja history)', action: () => { compareOpen.value = compareOpen.value === w.key ? null : w.key } },
    { label: 'Open on poe.ninja (full history)', icon: 'fas fa-external-link-alt', disabled: !w.now, action: () => { if (w.now) open(w.now.url) } },
    { divider: true },
    { label: 'Stop watching', icon: 'fas fa-trash-alt', action: () => { removeWatch(w.key) } }
  ]
}
function fmt (n: number) { return n >= 100 ? Math.round(n) : Math.round(n * 10) / 10 }

const sparkOptions = {
  chart: { sparkline: { enabled: true }, animations: { enabled: false } },
  stroke: { curve: 'smooth', width: 1, colors: ['#a0aec0'] },
  fill: { colors: ['#4a5568'], type: 'solid' },
  tooltip: { enabled: false }
}
const lineOptions = {
  chart: { sparkline: { enabled: true }, animations: { enabled: false } },
  stroke: { curve: 'straight', width: 1.5, colors: ['#ecc94b'] },
  xaxis: { type: 'datetime' },
  tooltip: { enabled: true, theme: 'dark', x: { format: 'dd MMM HH:mm' }, y: { formatter: (v: number) => `${fmt(v)} ${unit.value.short}` } }
}
</script>
