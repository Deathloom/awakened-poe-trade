<template>
  <!-- Deathloom fork: Profit, was Money tools (overlay, in game, Orbhoarder window). Prices
       from the poe.ninja economy data the app already downloads. -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800 text-xs">
    <div class="flex flex-wrap items-center gap-1 px-2 py-1 border-b border-gray-700 shrink-0">
      <span class="lg-head mr-1"><i class="fas mr-1 text-gray-500" :class="only ? headIcon : 'fa-piggy-bank'" />{{ only ? headLabel : 'Profit' }}</span>
      <!-- UI review 13 Dec 2026: the shared sub-tab bar (same look as every window tab) -->
      <SubTabBar :tabs="shownTabs" :active="cur" :view="tab && !only ? 'profit' : undefined" @pick="setTab($event as ProfitTab)" />
      <span class="ml-auto text-gray-500">{{ league ?? 'no league' }}<span v-if="divine"> · 1 div = {{ Math.round(divine) }} {{ unit.short }}</span></span>
    </div>

    <div v-if="ninja.initialLoading()" class="p-2 text-gray-500">Loading prices from poe.ninja…</div>

    <!-- App review wave R (1 Dec 2026): Profit = currency tools. Crafting costs moved
         to Craft, Loot split and Farming to Mapping, the league planners (Viscera,
         Temple, Wombgifts) to Reference → League. The panel (overlay, in game, All
         tab) keeps Loot split and Farming so they're still a hotkey away in game. -->
    <!-- Deathloom fork (Strategy advisor): which farming strategy pays most -->
    <StrategyAdvisor v-else-if="cur === 'advisor'" />
    <!-- Deathloom fork (Content value): Inscribed Ultimatums first, by profit -->
    <ContentValue v-else-if="cur === 'content'" :items="all" :money="money" :divine="divine" />
    <MarketGems v-else-if="cur === 'gems'" class="flex-1 min-h-0" />
    <MarketFarming v-else-if="cur === 'farm'" class="flex-1 min-h-0" />
    <!-- Deathloom fork (N3): party loot split (copy a share line for party chat) -->
    <LootSplit v-else-if="cur === 'split'" :divine="divine" />
    <!-- Deathloom fork (Codex tools 2/3): divination card sets vs reward -->
    <DivCards v-else-if="cur === 'cards'" :items="all" :money="money" />
    <!-- Deathloom fork (Codex tools 3/3): dust per chaos (Kingsmarch disenchanting) -->
    <DustTable v-else-if="cur === 'dust'" :items="all" :money="money" />

    <!-- Currency counter -->
    <div v-else class="flex-1 min-h-0 flex flex-col">
      <div class="flex items-baseline gap-2 px-2 py-1 shrink-0">
        <span class="text-gray-300">Total:</span>
        <span class="text-yellow-300 text-sm">{{ money(total.chaos) }}</span>
        <span v-if="divine && total.chaos >= divine" class="text-gray-500">({{ Math.round(total.chaos) }} {{ unit.short }})</span>
        <button class="ui-btn ui-btn-quiet ml-auto" title="Set all counts to 0" @click="clearAll"><i class="fas fa-undo mr-1" />Clear</button>
      </div>
      <div class="flex-1 min-h-0 overflow-y-auto px-2 space-y-0.5">
        <div class="flex items-center gap-2">
          <span class="flex-1">{{ unit.item }}</span>
          <input :value="counter.chaos || ''" type="number" min="0" class="w-16 bg-gray-900 rounded px-1 text-right" placeholder="0"
            @input="setChaos(($event.target as HTMLInputElement).valueAsNumber)">
          <span class="w-16 text-right text-gray-500 font-mono">{{ counter.chaos ? money(counter.chaos) : '' }}</span>
          <span class="w-4" />
        </div>
        <div v-for="name of names" :key="name" class="flex items-center gap-2">
          <span class="flex-1 truncate" :class="price(name) == null ? 'text-gray-500' : ''" :title="price(name) == null ? 'No poe.ninja price' : `1 = ${money(price(name)!)}`">{{ name }}</span>
          <input :value="counter.counts[name] || ''" type="number" min="0" class="w-16 bg-gray-900 rounded px-1 text-right" placeholder="0"
            @input="setCount(name, ($event.target as HTMLInputElement).valueAsNumber)">
          <span class="w-16 text-right text-gray-500 font-mono">{{ counter.counts[name] && price(name) != null ? money(price(name)! * counter.counts[name]) : '' }}</span>
          <button v-if="counter.extra.includes(name)" class="ui-btn ui-btn-quiet px-1" title="Remove" @click="removeExtra(name)"><i class="fas fa-times" /></button>
          <span v-else class="w-4" />
        </div>
        <div class="flex items-center gap-2 pt-1">
          <input v-model="addName" list="money-item-names" class="flex-1 min-w-0 bg-gray-900 rounded px-1" :placeholder="poe2 ? 'Add another item (omen, rune, essence…)' : 'Add another item (thread, fossil, essence…)'" spellcheck="false"
            @keydown.enter="addExtra">
          <datalist id="money-item-names"><option v-for="n of itemNames" :key="n" :value="n" /></datalist>
          <button class="ui-btn" :disabled="!addName.trim()" @click="addExtra">Add</button>
        </div>
      </div>
      <div class="px-2 py-1 text-gray-500 shrink-0">
        <i class="fas fa-info-circle mr-1" />Type what's in your stash (counts stay on this PC, one list per game). Values at today's poe.ninja prices.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onUnmounted, ref, watch } from 'vue'
import { usePoeninja } from '@/web/background/Prices'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig } from '@/web/Config'
import MarketGems from '../market-history/MarketGems.vue'
import MarketFarming from '../market-history/MarketFarming.vue'
import { coreUnitFor } from '../market-history/core-unit'
import { gameKey } from '../game-storage'
import { defaultCurrencies, loadCounter, saveCounter, counterTotal, COUNTER_KEY, type CounterState } from './money'
import { PROFIT_TABS, profitTabsFor, type ProfitTab } from './profit-tabs'
import { useSubTab } from '../desktop/view-route'
import SubTabBar from '../desktop/SubTabBar.vue'
import { contentFocus } from '../content-value/content-nav'
import { openView } from '../help/help-nav'
import { offerUndo } from '../undo/undo'

const LootSplit = defineAsyncComponent(async () => await import('./LootSplit.vue'))
const DivCards = defineAsyncComponent(async () => await import('./DivCards.vue'))
const DustTable = defineAsyncComponent(async () => await import('./DustTable.vue'))
const ContentValue = defineAsyncComponent(async () => await import('../content-value/ContentValue.vue'))
const StrategyAdvisor = defineAsyncComponent(async () => await import('./StrategyAdvisor.vue'))

// tab: the Orbhoarder window's Profit tab (Loot split and Farming live on Mapping there)
// only (layout review 22 Dec 2026, step 4): the window shows a few of these tools on
// another tab (Market → Currency counter, Market → Flips), under its own name
const props = defineProps<{ tab?: boolean, only?: readonly ProfitTab[], label?: string, icon?: string }>()
const poe2 = computed(() => AppConfig().game === 'poe2')
const unit = computed(() => coreUnitFor(AppConfig().game))
const shownTabs = computed(() => props.only
  ? profitTabsFor(poe2.value ? 'poe2' : 'poe1', 'panel').filter(t => props.only!.includes(t.id))
  : profitTabsFor(poe2.value ? 'poe2' : 'poe1', props.tab ? 'tab' : 'panel'))
const headLabel = computed(() => props.label ?? shownTabs.value[0]?.label ?? 'Profit')
const headIcon = computed(() => props.icon ?? 'fa-coins')
const ONLY_KEY = computed(() => `deathloom.money-tab.only.${(props.only ?? []).join('-')}.v1`)
const onlyTab = ref<string>((() => { try { return localStorage.getItem(ONLY_KEY.value) ?? '' } catch { return '' } })())
// the panel (overlay, in game, Dashboard) keeps its own choice
const TAB_KEY = 'deathloom.money-tab.v1'
const panelTab = ref<string>((() => {
  try { return localStorage.getItem(TAB_KEY) ?? 'advisor' } catch { return 'advisor' }
})())
// UI review 13 Dec 2026: the window's Profit tab uses the shared sub-tab (view-route.ts; the
// old choice moved over once), so Ctrl+K, Help links and the ? open its sub-tabs
const windowTab = useSubTab<ProfitTab>('profit', PROFIT_TABS.map(t => t.id), 'advisor')
const savedTab = computed<string>(() => props.only ? onlyTab.value : props.tab ? windowTab.value : panelTab.value)
// a saved sub-tab this game / place doesn't show (e.g. Gems in PoE2): the first one shown
const cur = computed<ProfitTab>(() => shownTabs.value.find(t => t.id === savedTab.value)?.id ?? shownTabs.value[0]?.id ?? 'advisor')
function setTab (t: ProfitTab) {
  if (props.only) { onlyTab.value = t; try { localStorage.setItem(ONLY_KEY.value, t) } catch {} return }
  if (props.tab) { windowTab.value = t; return }
  panelTab.value = t
  try { localStorage.setItem(TAB_KEY, t) } catch {}
}
// the Advisor's "Content value" button (mechanic drops)
// layout review 22 Dec 2026: in the window Content value is League → Rewards
watch(contentFocus, (id) => { if (!id) return; if (props.tab) openView('league/rewards'); else setTab('content') })

const ninja = usePoeninja()
const leagues = useLeagues()
const league = computed(() => leagues.selectedId.value)
const divine = computed(() => ninja.xchgRate.value)
onUnmounted(ninja.keepPricesFresh())

const all = computed(() => {
  if (ninja.dbVersion.value < 0) return []
  return ninja.allItems()
})

// Currency counter
const counter = ref<CounterState>(loadCounter())
const onStorage = (e: StorageEvent) => { if (e.key === gameKey(COUNTER_KEY)) counter.value = loadCounter() }
window.addEventListener('storage', onStorage)
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
})
const defaults = computed(() => defaultCurrencies(poe2.value ? 'poe2' : 'poe1'))
const names = computed(() => [...defaults.value, ...counter.value.extra.filter(n => !defaults.value.includes(n))])
const priceIndex = computed(() => {
  const m = new Map<string, number>()
  for (const it of all.value) {
    if (it.ns === 'ITEM' && !it.variant && !m.has(it.name)) m.set(it.name, it.chaos)
  }
  return m
})
const itemNames = computed(() => [...priceIndex.value.keys()].sort())
function price (name: string): number | null {
  return priceIndex.value.get(name) ?? null
}
const total = computed(() => counterTotal(counter.value, price))
function update (fn: (c: CounterState) => void) {
  const c = loadCounter()
  fn(c)
  saveCounter(c)
  counter.value = c
}
function setChaos (v: number) { update(c => { c.chaos = Number.isFinite(v) && v > 0 ? v : 0 }) }
function setCount (name: string, v: number) {
  update(c => {
    c.counts = Object.fromEntries(Object.entries({ ...c.counts, [name]: v }).filter(([, n]) => Number.isFinite(n) && n > 0))
  })
}
const addName = ref('')
function addExtra () {
  const n = addName.value.trim()
  if (!n) return
  const known = itemNames.value.find(x => x.toLowerCase() === n.toLowerCase()) ?? n
  update(c => { if (!defaults.value.includes(known) && !c.extra.includes(known)) c.extra.push(known) })
  addName.value = ''
}
function removeExtra (name: string) {
  update(c => {
    c.extra = c.extra.filter(x => x !== name)
    c.counts = Object.fromEntries(Object.entries(c.counts).filter(([n]) => n !== name))
  })
}
function clearAll () {
  const was = { chaos: counter.value.chaos, counts: { ...counter.value.counts } }
  offerUndo('Counts cleared', () => { update(c => { c.chaos = was.chaos; c.counts = was.counts }) })
  update(c => { c.chaos = 0; c.counts = {} })
}

function money (chaos: number) {
  const d = divine.value
  const u = unit.value.short
  if (d && Math.abs(chaos) >= d) return `${(chaos / d).toFixed(1)} div`
  return chaos >= 10 || chaos <= -10 ? `${Math.round(chaos)} ${u}` : `${Math.round(chaos * 10) / 10} ${u}`
}
</script>
