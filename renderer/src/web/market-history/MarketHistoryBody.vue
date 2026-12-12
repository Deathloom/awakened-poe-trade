<template>
  <!-- Deathloom fork (body, used by the overlay widget and the desktop window): price trends for watched items (poe.ninja 7 days + points recorded by the overlay) -->
  <div class="widget-default-style flex flex-col text-gray-200 leading-tight text-sm" :style="fill ? { width: '100%', height: '100%' } : { width: '30rem', maxHeight: '80vh' }">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 py-1 bg-gray-900 rounded-t shrink-0">
      <span class="text-gray-500"><i class="fas fa-chart-line mr-1" />Market</span>
      <!-- Deathloom fork: Market overview is a tab here (was its own panel); 20 Nov: market tools tabs -->
      <div class="flex flex-wrap gap-px">
        <button v-for="t of shownTabs" :key="t.id" class="ui-tab" :class="{ 'ui-tab-on': curTab === t.id }" :title="poe2 && t.id === 'shop' ? SHOP_TIP_POE2 : t.title" @click="setTab(t.id)">{{ t.label }}</button>
      </div>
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
      <market-bulk v-else />
    </div>
    <div v-else class="overflow-y-auto min-h-0 p-1">
      <price-alerts-summary />
      <div v-if="watchNotice" class="p-1 mb-1 rounded bg-red-900 text-red-100 text-xs">{{ watchNotice }}</div>
      <div v-if="!items.length" class="p-1 text-gray-500">
        Nothing watched yet. Press the <i class="far fa-star" /> next to an item in the market list<template v-if="!poe2">, or next to its poe.ninja price in a price check</template>.
      </div>
      <div v-for="w of items" :key="w.key" class="rounded bg-gray-900 mb-1 p-1">
        <div class="flex items-center gap-x-2">
          <item-icon :icon="w.icon" :name="w.name" size="w-6 h-6" />
          <span class="truncate flex-1" :title="w.label">{{ w.label }}</span>
          <span v-if="w.now" class="text-yellow-300 shrink-0">{{ fmt(w.now.chaos) }} {{ unit.short }}</span>
          <span v-else class="text-gray-600 shrink-0 text-xs">no price</span>
          <span v-if="w.change != null" class="text-xs shrink-0 w-12 text-right" :class="w.change >= 0 ? 'text-green-500' : 'text-red-400'">
            {{ w.change >= 0 ? '+' : '' }}{{ Math.round(w.change) }}%</span>
          <button class="ui-btn ui-btn-quiet shrink-0" :class="{ 'ui-btn-on': w.alert }" :disabled="!w.now"
            :title="w.alert ? `Alert when the price moves ${w.alert.pct}% from ${fmt(w.alert.base)} ${unit.short} (click to change)` : 'Price alert: tell me when the price moves (click: 10%, 20%, 50%, off)'"
            @click="cycleAlert(w)"><i class="fas fa-bell mr-1" />{{ w.alert ? w.alert.pct + '%' : 'Alert' }}</button>
          <button v-if="alertCount(w)" class="ui-btn ui-btn-quiet shrink-0" :class="{ 'ui-btn-on': alertOpen === w.key }"
            :title="`${alertCount(w)} price line(s): tell me when the price goes above / below (click to see)`" @click="toggleAlert(w.key)"><i class="fas fa-bell mr-1" />{{ alertCount(w) }} {{ alertCount(w) === 1 ? 'line' : 'lines' }}</button>
          <ui-menu :items="rowMenu(w)" align-right title="More: price line, open on poe.ninja, stop watching" button-class="ui-btn-quiet" />
        </div>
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
    </div>
  </div>
</template>

<script setup lang="ts">
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { logNotice } from '../notice-log/notice-log'
import MarketOverview from './MarketOverview.vue'
import MarketShopping from './MarketShopping.vue'
import MarketSell from './MarketSell.vue'
import MarketBulk from './MarketBulk.vue'
import DivineChip from './DivineChip.vue'
import PriceAlertForm from './PriceAlertForm.vue'
import LeagueCompare from './LeagueCompare.vue'
import PriceAlertsSummary from './PriceAlertsSummary.vue'
import { usePriceAlerts } from './price-alerts-store'
import UiMenu, { type UiMenuItem } from '../ui/UiMenu.vue'
import { computed, onUnmounted, ref, watch } from 'vue'
import VueApexcharts from '../ui/LazyChart'
import { usePoeninja } from '@/web/background/Prices'
import { MARKET_TABS } from '../desktop/tabs'
import { AppConfig } from '@/web/Config'
import { coreUnitFor } from './core-unit'
import { useLeagues } from '@/web/background/Leagues'
import { watchlist, removeWatch, recordPrices, setAlert, watchNotice, ALERT_STEPS, type WatchedItem } from './watchlist'

// active: the panel is on screen; fill: take the whole space (desktop window)
const props = defineProps<{ active?: boolean, fill?: boolean, tabs?: boolean }>()
const TAB_KEY = 'deathloom.market.tab.v1'
const TABS = MARKET_TABS
// Deathloom fork (layout review steps 3 and 5): Gems, Crafting and Farming moved to the
// Profit panel (Farming is on the window's Mapping tab too)
type Tab = typeof TABS[number]['id']
const tab = ref<Tab>((() => { try { const v = localStorage.getItem(TAB_KEY); return TABS.some(t => t.id === v) ? v as Tab : 'watched' } catch { return 'watched' } })())
// the window's Market view shows All prices on the right, so that tab isn't listed there
const shownTabs = computed(() => TABS.filter(t => props.tabs !== false || t.id !== 'all'))
const curTab = computed<Tab>(() => props.tabs === false && tab.value === 'all' ? 'watched' : tab.value)
function setTab (t: Tab) {
  tab.value = t
  try { localStorage.setItem(TAB_KEY, t) } catch {}
}
const { findPriceByQuery, queuePricesFetch } = usePoeninja()
// Deathloom fork (PoE2 parity P2): PoE2 prices are in exalted
const poe2 = computed(() => AppConfig().game === 'poe2')
const unit = computed(() => coreUnitFor(AppConfig().game))
const SHOP_TIP_POE2 = 'Things you want to buy (From build adds your PoE2 build\'s uniques): price now, a week of prices, and whether to buy now or wait'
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
  const shown = items.value.filter(w => w.now)
  const hits = recordPrices(shown.map(w => ({ key: w.key, chaos: w.now!.chaos })))
  for (const h of hits) notify(shown.find(w => w.key === h.key)?.label ?? h.key, h.change, h.chaos)
}

// Deathloom fork (idea 4): price alerts
function cycleAlert (w: WatchedItem & { now: { chaos: number } | null }) {
  const i = ALERT_STEPS.indexOf(w.alert?.pct ?? 0)
  setAlert(w.key, ALERT_STEPS[(i + 1) % ALERT_STEPS.length], w.now?.chaos)
}
function notify (label: string, change: number, chaos: number) {
  const text = `${label}: ${change >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(change))}% to ${fmt(chaos)} ${unit.value.short}`
  // Deathloom fork (N18): Recent alerts
  logNotice('watch', text)
  try {
    // eslint-disable-next-line no-new
    new Notification('Orbhoarder price alert', { body: text, silent: false })
  } catch {}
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

function open (url: string) { window.open(url) }
// Deathloom fork (backlog #32): league compare under a watched row
const compareOpen = ref<string | null>(null)
function detailsIdOf (url: string) { return url.split('/').pop() ?? '' }
function rowMenu (w: { key: string, now: { url: string } | null }): UiMenuItem[] {
  return [
    { label: 'Price line above / below…', icon: 'fas fa-bell', disabled: !w.now, hint: 'Tell me (phone or Windows notification) when the price crosses a line', action: () => { toggleAlert(w.key) } },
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
