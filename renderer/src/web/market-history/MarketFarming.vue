<template>
  <!-- Deathloom fork (20 Nov): farming profit — profit per hour per strategy / league mechanic,
       from the maps This session tracked and the loot typed in there -->
  <div class="flex flex-col h-full min-h-0 text-xs">
    <div class="flex flex-wrap items-center gap-2 px-2 py-1 shrink-0">
      <label class="flex items-center gap-1 flex-1 min-w-[12rem]" title="What you're farming now (e.g. 'Breach + Wombgifts'). New maps get this label.">
        <span class="text-gray-400 shrink-0">Farming now:</span>
        <input v-model="strategy" list="farm-strategies" class="flex-1 min-w-0 bg-gray-900 rounded px-1 py-0.5" placeholder="Name your strategy" spellcheck="false" @change="setStrategy">
        <datalist id="farm-strategies"><option v-for="s of known" :key="s" :value="s" /></datalist>
      </label>
      <div class="flex gap-px">
        <button class="ui-tab" :class="{ 'ui-tab-on': by === 'strategy' }" @click="by = 'strategy'">By strategy</button>
        <button class="ui-tab" :class="{ 'ui-tab-on': by === 'mechanic' }" @click="by = 'mechanic'">By mechanic</button>
      </div>
      <select v-model="range" class="bg-gray-900 rounded px-1 py-0.5" title="Which maps count">
        <option value="league">This league</option>
        <option value="7d">Last 7 days</option>
        <option value="all">Everything</option>
      </select>
    </div>
    <!-- Deathloom fork (N9): what the current strategy costs per map -->
    <div v-if="strategy.trim()" class="px-2 pb-1 shrink-0">
      <div class="flex flex-wrap items-center gap-1">
        <span class="text-gray-400" :title="`What you put in each map of this strategy (${poe2 ? 'tablets, splinters, the waystone' : 'scarabs, fragments, the map'}…). Priced with poe.ninja; maps of this strategy count this cost instead of This session's Cost/map.`">Cost per map:</span>
        <span v-for="(it, i) of setup.items" :key="it.name" class="flex items-center gap-0.5 rounded bg-gray-900 px-1">
          <input :value="it.qty" type="number" min="1" class="w-8 bg-transparent text-right" title="How many per map" @change="setQty(i, ($event.target as HTMLInputElement).valueAsNumber)">
          <span :class="itemPrice(it.name) == null ? 'text-gray-500' : ''" :title="itemPrice(it.name) == null ? 'No poe.ninja price: not counted' : money(itemPrice(it.name)! * it.qty)">{{ it.name }}</span>
          <button class="ui-btn ui-btn-quiet px-0.5" title="Remove" aria-label="Remove" @click="removeItem(i)"><i class="fas fa-times" /></button>
        </span>
        <input v-model="newItem" list="farm-setup-items" class="w-40 bg-gray-900 rounded px-1 py-0.5" :placeholder="poe2 ? '+ tablet, splinter…' : '+ scarab, fragment…'" spellcheck="false" @change="addItem">
        <datalist id="farm-setup-items"><option v-for="n of itemNames" :key="n" :value="n" /></datalist>
        <label class="flex items-center gap-0.5 text-gray-400" title="Anything else per map, typed (e.g. the map itself)">+
          <input :value="setup.extra || ''" type="number" min="0" step="any" class="w-12 bg-gray-900 rounded px-1 text-right" placeholder="0" @change="setExtra(($event.target as HTMLInputElement).valueAsNumber)">{{ unit.short }}</label>
        <span class="ml-auto font-mono text-yellow-300" :title="setupNow.missing.length ? `Not priced: ${setupNow.missing.join(', ')}` : 'Cost per map at today\'s poe.ninja prices'">= {{ money(setupNow.chaos) }}</span>
      </div>
      <!-- 22 Dec ideas #14: the set got dearer (or cheaper) since you set it up -->
      <div v-if="drift" class="text-xs mt-0.5" :class="drift.up ? 'text-yellow-400' : 'text-green-400'">
        This set costs {{ drift.pct }}% {{ drift.up ? 'more' : 'less' }} per map than when you last changed it ({{ money(setup.chaos) }} then, {{ money(setupNow.chaos) }} now at poe.ninja prices).
      </div>
      <!-- Deathloom fork (backlog #25): start from another strategy's set, and break-even -->
      <div v-if="!setup.items.length && !setup.extra && presets.length" class="flex items-center gap-1 mt-0.5">
        <span class="text-gray-400">Start from a saved set:</span>
        <select class="bg-gray-900 rounded px-1 py-0.5" :value="''" title="Copies that strategy's scarabs, tablets and extra here; change them after" @change="usePreset(($event.target as HTMLSelectElement).value)">
          <option value="" disabled>pick one</option>
          <option v-for="p of presets" :key="p.name" :value="p.name">{{ p.name }} ({{ p.items }} item{{ p.items === 1 ? '' : 's' }}, {{ money(p.chaos) }})</option>
        </select>
      </div>
      <div v-if="even.need > 0" class="flex flex-wrap items-baseline gap-x-1 mt-0.5" :title="evenTitle">
        <span class="text-gray-400">Break-even:</span>
        <span>a map must bring <span class="font-mono text-gray-200">{{ money(even.need) }}</span> of loot.</span>
        <template v-if="even.loot != null">
          <span class="text-gray-400">Your {{ even.maps }} map{{ even.maps === 1 ? '' : 's' }} of it averaged <span class="font-mono text-gray-200">{{ money(even.loot) }}</span><template v-if="even.ratio != null"> (×{{ even.ratio.toFixed(1) }})</template>.</span>
          <span v-if="even.verdict === 'pays'" class="text-green-300">Pays off</span>
          <span v-else-if="even.verdict === 'thin'" class="text-yellow-400">Barely pays</span>
          <span v-else-if="even.verdict === 'loses'" class="text-red-400">Loses money</span>
          <span v-else class="text-gray-500">{{ BREAK_EVEN_FEW - even.maps }} more map{{ BREAK_EVEN_FEW - even.maps === 1 ? '' : 's' }} with loot for a verdict</span>
        </template>
        <span v-else class="text-gray-500">Add loot to your maps in This session to compare.</span>
      </div>
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2">
      <!-- Deathloom fork (Q19): weekly report card + profit-drop nudge -->
      <farm-nudge class="py-1" :runs="allRuns" :strategy="strategy" />
      <!-- 22 Dec ideas #10: profit per hour by what you put into each map -->
      <div v-if="juice.length" class="my-1 p-1.5 rounded border border-gray-700 bg-gray-900">
        <div class="text-gray-300" title="Your runs split by cost per map into groups of about the same size (this list's filter applies)">Spending per map vs profit</div>
        <div v-for="j of juice" :key="j.from" class="flex items-baseline gap-2" :class="j === bestJuice ? 'text-yellow-300' : 'text-gray-400'">
          <span class="w-32">{{ j.from === j.to ? money(j.from) : `${money(j.from)} to ${money(j.to)}` }}/map</span>
          <span class="text-gray-500">{{ j.maps }} maps</span>
          <span class="ml-auto font-mono" :class="j.perHour < 0 ? 'text-red-400' : ''">{{ money(j.perHour) }}/h</span>
        </div>
        <div v-if="bestJuice" class="text-gray-500 text-xs">Best per hour so far: {{ bestJuice.from === bestJuice.to ? money(bestJuice.from) : `${money(bestJuice.from)} to ${money(bestJuice.to)}` }} per map.</div>
      </div>
      <!-- 100 ideas #16, #19, #20, #29: your maps by name (runs saved since 22 Dec 2026) -->
      <div class="my-1 p-1.5 rounded border border-gray-700 bg-gray-900">
        <div class="flex flex-wrap items-baseline gap-2">
          <span class="text-gray-300" :title="`Each ${mapWord} name from your runs (this list's filter applies): profit per hour from the loot you added, average and best time`">Your {{ mapWord }}s</span>
          <span v-if="topLevel" class="text-gray-500" title="The highest area level among these runs">highest area level {{ topLevel }}</span>
          <button v-if="mapRows.length" class="ml-auto ui-btn ui-btn-quiet px-1 py-0" title="Copy all your maps as a table (tab-separated) for Discord, Excel or Sheets" @click="copyMaps"><i class="fas mr-1" :class="mapsCopied ? 'fa-check text-green-400' : 'fa-copy'" />{{ mapsCopied ? 'Copied' : 'Copy' }}</button>
          <div class="flex gap-px" :class="{ 'ml-auto': !mapRows.length }">
            <button v-for="v of MAP_VIEWS" :key="v.key" class="ui-tab" :class="{ 'ui-tab-on': mapView === v.key }" @click="mapView = v.key">{{ v.label }}</button>
          </div>
        </div>
        <div v-if="!mapRows.length" class="text-gray-500">No {{ mapWord }} names yet: runs keep their {{ mapWord }}'s name from 22 Dec 2026 on, once you add loot in This session.</div>
        <div v-else-if="mapView !== 'all' && !shownMaps.length" class="text-gray-500">{{ mapView === 'fav' ? `No favourites yet: star a ${mapWord} under All.` : `Best and worst need ${FEW_RUNS} runs of a ${mapWord}.` }}</div>
        <table v-else class="w-full">
          <tr class="text-gray-500"><th class="w-4" /><th class="text-left font-normal">{{ poe2 ? 'Waystone' : 'Map' }}</th><th class="text-right font-normal">Runs</th><th class="text-right font-normal">Avg time</th><th class="text-right font-normal">Best</th><th class="text-right font-normal">Per hour</th></tr>
          <template v-for="(r, i) of shownMaps" :key="r.name">
            <tr v-if="mapView === 'bw' && i === bw.best.length && bw.worst.length" class="text-gray-500"><td colspan="6" class="pt-1">Worst</td></tr>
            <tr class="border-t border-gray-800">
              <td><button class="ui-btn ui-btn-quiet px-0 py-0" :title="r.fav ? 'Remove from favourites' : 'Add to favourites'" :aria-label="r.fav ? `Unstar ${r.name}` : `Star ${r.name}`" @click="starMap(r.name)"><i :class="r.fav ? 'fas fa-star text-yellow-400' : 'far fa-star text-gray-500'" /></button></td>
              <td class="truncate max-w-0 w-1/3">{{ r.name }}<span v-if="r.level" class="text-gray-500"> · {{ r.level }}</span></td>
              <td class="text-right">{{ r.runs }}</td>
              <td class="text-right font-mono">{{ mmss(r.avgMs) }}</td>
              <td class="text-right font-mono">{{ mmss(r.bestMs) }}</td>
              <td class="text-right font-mono" :class="r.perHour < 0 ? 'text-red-400' : 'text-yellow-300'">{{ money(r.perHour) }}/h</td>
            </tr>
          </template>
        </table>
      </div>
      <div v-if="week" class="my-1 p-1.5 rounded border border-gray-700 bg-gray-900 space-y-0.5">
        <div class="flex items-baseline gap-2">
          <span class="text-gray-300">Last 7 days</span>
          <span class="text-gray-500">{{ week.maps }} map{{ week.maps === 1 ? '' : 's' }} · {{ week.hours.toFixed(1) }} h</span>
          <span class="ml-auto font-mono" :class="week.profit < 0 ? 'text-red-400' : 'text-yellow-300'" title="Loot minus map costs">{{ money(week.profit) }}</span>
          <span class="font-mono" :class="week.perHour < 0 ? 'text-red-400' : 'text-yellow-300'">{{ money(week.perHour) }}/h</span>
        </div>
        <div v-if="week.prev" class="text-gray-500">
          Week before: {{ week.prev.maps }} maps, {{ money(week.prev.perHour) }}/h<template v-if="week.change != null">
            · <span :class="week.change < 0 ? 'text-red-400' : 'text-green-300'">{{ week.change < 0 ? '▼' : '▲' }} {{ Math.abs(Math.round(week.change * 100)) }} % per hour</span></template>
        </div>
        <div v-if="week.strategies.length" class="flex flex-wrap gap-x-3 text-gray-400">
          <span v-for="(s, i) of week.strategies.slice(0, 4)" :key="s.name" :class="{ 'text-green-300': i === 0 && week.strategies.length > 1 }">{{ s.name }} {{ money(s.perHour) }}/h <span class="text-gray-600">({{ s.maps }})</span></span>
        </div>
        <div v-if="week.tip" class="text-gray-300"><i class="fas fa-lightbulb mr-1 text-gray-500" />{{ week.tip }}</div>
      </div>
      <div v-if="!stats.length" class="text-gray-500 py-1">
        No maps with loot yet. Play maps with This session open and add each map's loot there (+20{{ unit.short }}, +50{{ unit.short }}, +1 div or type it). Then the profit per hour of each strategy shows up here.
      </div>
      <table v-else class="w-full">
        <tr class="text-gray-500 sticky top-0 bg-gray-800">
          <th class="text-left font-normal">{{ by === 'strategy' ? 'Strategy' : 'Mechanic' }}</th>
          <th class="text-right font-normal pr-2">Maps</th>
          <th class="text-right font-normal pr-2" title="Average minutes per map">Min/map</th>
          <th class="text-right font-normal pr-2" title="What one map cost you (setup or Cost/map)">Cost/map</th>
          <th class="text-right font-normal pr-2" title="Loot for every 1 spent on the map (×1 = break even)">Return</th>
          <th class="text-right font-normal pr-2" title="Loot minus map cost, per map">Per map</th>
          <th class="text-right font-normal">Per hour</th>
        </tr>
        <tr v-for="(s, i) of stats" :key="s.name" class="border-t border-gray-800" :class="{ 'text-green-300': i === 0 && stats.length > 1 && s.perHour > 0 }">
          <td class="truncate max-w-0 w-full" :title="s.name">{{ s.name }}</td>
          <td class="text-right pr-2">{{ s.maps }}</td>
          <td class="text-right pr-2">{{ s.minutesPerMap.toFixed(1) }}</td>
          <td class="text-right pr-2 font-mono text-gray-400">{{ s.costPerMap ? money(s.costPerMap) : '–' }}</td>
          <td class="text-right pr-2 font-mono" :class="s.returnRate != null && s.returnRate < 1 ? 'text-red-400' : 'text-gray-300'">{{ s.returnRate != null ? `×${s.returnRate.toFixed(1)}` : '–' }}</td>
          <td class="text-right pr-2 font-mono" :class="s.perMap < 0 ? 'text-red-400' : ''">{{ money(s.perMap) }}</td>
          <td class="text-right font-mono" :class="s.perHour < 0 ? 'text-red-400' : 'text-yellow-300'">{{ money(s.perHour) }}</td>
        </tr>
      </table>
      <div v-if="stats.length && few" class="text-gray-500 py-1">Fewer than 10 maps per row: one lucky drop moves the numbers a lot.</div>
    </div>
    <div class="px-2 py-1 text-gray-500 shrink-0">
      <i class="fas fa-info-circle mr-1" />Profit = the loot you add in This session minus the strategy's cost per map (or This session's Cost/map). Mechanics come from the NPCs you hear in the map. Kept on this PC.
    </div>
  </div>
</template>

<script setup lang="ts">
import { yourMaps, bestAndWorst, highestLevel, parseFavs, toggleFav, MAP_FAVS_KEY, FEW_RUNS } from './your-maps'
import { toTsv } from '../format/numbers'
import { Host } from '@/web/background/IPC'
import { gameKey } from '../game-storage'
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useMarket } from './use-market'
import FarmNudge from './FarmNudge.vue'
import {
  weeklyReport, FARM_RUNS_KEY, FARM_STRATEGY_KEY, FARM_SETUPS_KEY, farmingStats, loadFarmRuns, loadStrategy, mergeRuns, runsFromSession, saveStrategy,
  loadSetups, saveSetups, setupCost, setupDrift, MAX_SETUP_ITEMS, type StrategySetup,
  breakEven, otherSets, BREAK_EVEN_FEW, juiceCurve, type JuiceStep
} from './market-tools'
import { PLAY_SESSION_KEY, loadMapCost, loadPlaySession } from '../companion/play-session'
import { AppConfig } from '@/web/Config'

const { money, league, unit, all, itemPrice, ninja } = useMarket()
// Deathloom fork: PoE2 maps take tablets and splinters, not scarabs
const poe2 = computed(() => AppConfig().game === 'poe2')
ninja.queuePricesFetch()
const strategy = ref(loadStrategy())
function setStrategy () { saveStrategy(strategy.value) }
const by = ref<'strategy' | 'mechanic'>('strategy')
const range = ref<'league' | '7d' | 'all'>('league')

const archived = shallowRef(loadFarmRuns())
const session = shallowRef(loadPlaySession())
function onStorage (e: StorageEvent) {
  if (e.key === gameKey(FARM_RUNS_KEY)) archived.value = loadFarmRuns()
  if (e.key === gameKey(PLAY_SESSION_KEY)) session.value = loadPlaySession()
  if (e.key === FARM_STRATEGY_KEY) strategy.value = loadStrategy()
  if (e.key === gameKey(FARM_SETUPS_KEY)) setups.value = loadSetups()
}

// ---- N9: cost per map of the current strategy ----
const setups = shallowRef<Record<string, StrategySetup>>(loadSetups())
const EMPTY: StrategySetup = { items: [], extra: 0, chaos: 0, at: 0 }
const setup = computed(() => setups.value[strategy.value.trim()] ?? EMPTY)
const setupNow = computed(() => setupCost(setup.value, itemPrice))
const drift = computed(() => setupDrift(setup.value.chaos, setupNow.value.chaos, setupNow.value.missing.length))
// exchange items poe.ninja prices (currency, scarabs, fragments…), for the picker
const itemNames = computed(() => [...new Set(all.value.filter(i => i.ns === 'ITEM' && !i.variant).map(i => i.name))].sort())
function putSetup (next: Omit<StrategySetup, 'chaos' | 'at'>) {
  const name = strategy.value.trim()
  if (!name) return
  saveStrategy(name)
  const all = Object.fromEntries(Object.entries(loadSetups()).filter(([k]) => k !== name))
  if (next.items.length || next.extra) all[name] = { ...next, chaos: setupCost(next, itemPrice).chaos, at: Date.now() }
  setups.value = all
  saveSetups(all)
}
const newItem = ref('')
function addItem () {
  const name = newItem.value.trim()
  newItem.value = ''
  if (!name || setup.value.items.length >= MAX_SETUP_ITEMS) return
  const items = setup.value.items.some(i => i.name === name)
    ? setup.value.items.map(i => i.name === name ? { ...i, qty: i.qty + 1 } : i)
    : [...setup.value.items, { name, qty: 1 }]
  putSetup({ items, extra: setup.value.extra })
}
function setQty (i: number, qty: number) {
  if (!Number.isFinite(qty) || qty < 1) return
  putSetup({ items: setup.value.items.map((it, j) => j === i ? { ...it, qty: Math.min(1000, Math.round(qty)) } : it), extra: setup.value.extra })
}
function removeItem (i: number) {
  putSetup({ items: setup.value.items.filter((_, j) => j !== i), extra: setup.value.extra })
}
function setExtra (v: number) {
  putSetup({ items: setup.value.items, extra: Number.isFinite(v) && v > 0 ? v : 0 })
}
// backlog #25: presets (other strategies' sets) and break-even against your own maps
const presets = computed(() => otherSets(setups.value, strategy.value))
function usePreset (name: string) {
  const p = setups.value[name]
  if (p) putSetup({ items: p.items.map(i => ({ ...i })), extra: p.extra })
}
const ownStat = computed(() => {
  const name = strategy.value.trim()
  return farmingStats(runs.value.filter(r => r.strategy === name), 'strategy')[0] ?? null
})
const even = computed(() => breakEven(setupNow.value.chaos, ownStat.value))
const evenTitle = computed(() => `Loot a map needs to cover what you put in it, at today's poe.ninja prices. Compared with the loot you typed for maps of this strategy (${range.value === 'league' ? 'this league' : range.value === '7d' ? 'last 7 days' : 'everything'}). Under ${BREAK_EVEN_FEW} maps there's no verdict yet.`)
// prices arrived or changed: maps from now on count today's cost
watch(all, () => {
  const cur = loadSetups()
  let changed = false
  for (const [k, v] of Object.entries(cur)) {
    const c = setupCost(v, itemPrice)
    if (!c.missing.length && Math.abs(c.chaos - v.chaos) > 0.01) { cur[k] = { ...v, chaos: c.chaos, at: Date.now() }; changed = true }
  }
  if (changed) { setups.value = cur; saveSetups(cur) }
})
// the session panel saves often; re-read now and then too (same window doesn't get storage events).
// Only while the window is shown; catch up as soon as it is shown again.
function reload () { session.value = loadPlaySession(); archived.value = loadFarmRuns() }
function onVisibility () { if (!document.hidden) reload() }
const timer = setInterval(() => { if (!document.hidden) reload() }, 30_000)
onMounted(() => {
  window.addEventListener('storage', onStorage)
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  document.removeEventListener('visibilitychange', onVisibility)
  clearInterval(timer)
})

// runs archived before this feature have no league: count them under "this league" only by date
const allRuns = computed(() => mergeRuns(archived.value, runsFromSession(session.value.maps, loadMapCost(), league.value ?? undefined, setups.value)))
const runs = computed(() => {
  let list = allRuns.value
  if (range.value === '7d') list = list.filter(r => r.at >= Date.now() - 7 * 86_400_000)
  if (range.value === 'league') list = list.filter(r => !r.league || r.league === league.value)
  return list
})
// recomputed with the 30 s reload (session changes), so "now" moves along
const week = computed(() => weeklyReport(allRuns.value, Date.now()))
const stats = computed(() => farmingStats(runs.value, by.value))
// 22 Dec ideas #10
const juice = computed(() => juiceCurve(runs.value))
// 100 ideas #16, #19, #20, #29
const mapWord = computed(() => poe2.value ? 'waystone' : 'map')
const MAP_VIEWS = [{ key: 'bw', label: 'Best and worst' }, { key: 'fav', label: 'Favourites' }, { key: 'all', label: 'All' }] as const
const mapView = ref<'bw' | 'fav' | 'all'>('bw')
const favs = ref<string[]>(parseFavs(localStorage.getItem(gameKey(MAP_FAVS_KEY))))
watch(() => AppConfig().game, () => { favs.value = parseFavs(localStorage.getItem(gameKey(MAP_FAVS_KEY))) })
function starMap (name: string) {
  favs.value = toggleFav(favs.value, name)
  try { localStorage.setItem(gameKey(MAP_FAVS_KEY), JSON.stringify(favs.value)) } catch {}
}
const mapRows = computed(() => yourMaps(runs.value, favs.value))
const bw = computed(() => bestAndWorst(mapRows.value))
const shownMaps = computed(() => mapView.value === 'all' ? mapRows.value : mapView.value === 'fav' ? mapRows.value.filter(r => r.fav) : [...bw.value.best, ...bw.value.worst])
const topLevel = computed(() => highestLevel(runs.value))
// 100 ideas #72
const mapsCopied = ref(false)
function copyMaps () {
  const rows: Array<Array<string | number>> = [[poe2.value ? 'Waystone' : 'Map', 'Area level', 'Runs', 'Avg time', 'Best time', `Profit per hour (${unit.value.short})`, 'Favourite'],
    ...mapRows.value.map(r => [r.name, r.level || '', r.runs, mmss(r.avgMs), mmss(r.bestMs), Math.round(r.perHour), r.fav ? 'yes' : ''])]
  Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text: toTsv(rows) } })
  mapsCopied.value = true
  setTimeout(() => { mapsCopied.value = false }, 1500)
}
function mmss (ms: number) {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const bestJuice = computed(() => juice.value.reduce<JuiceStep | null>((b, j) => !b || j.perHour > b.perHour ? j : b, null))
const few = computed(() => stats.value.some(s => s.maps < 10))
const known = computed(() => [...new Set(archived.value.map(r => r.strategy).filter(s => s && s !== 'No strategy set'))].sort())
</script>
