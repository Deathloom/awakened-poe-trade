<template>
  <!-- Deathloom fork (Strategy advisor, 3 Dec 2026): which farming strategy makes the most
       currency. Curated strategy table (strategy-table.ts) priced with poe.ninja; the
       player's own Farming runs replace the estimate after 10 maps. compact = the
       "Top 3 right now" card on Mapping → Farming and advisor. -->
  <div v-if="compact" class="px-2 py-1 text-xs">
    <div class="p-1.5 rounded border border-gray-700 bg-gray-900">
      <div class="flex items-baseline gap-2">
        <span class="text-gray-300"><i class="fas fa-compass mr-1 text-gray-500" />Strategy advisor: top 3 right now</span>
        <span class="text-gray-500">best per hour at today's poe.ninja prices</span>
      </div>
      <div v-if="!top.length" class="text-gray-500">{{ emptyText }}</div>
      <div v-for="r of top" :key="r.id" class="flex items-baseline gap-2">
        <span class="truncate" :title="r.def?.loot ?? 'Your own strategy'">{{ r.name }}</span>
        <span v-for="l of r.labels" :key="l" class="rounded px-1 bg-gray-800 text-green-300">{{ LABEL_TEXT[l] }}</span>
        <span class="ml-auto font-mono text-yellow-300">{{ money(r.perHour) }}/h</span>
        <span class="text-gray-500 w-14 text-right">{{ basisText(r) }}</span>
        <button class="ui-btn ui-btn-quiet px-1" :title="startTitle(r)" :aria-label="startTitle(r)" @click="startRun(r)"><i class="fas fa-play" /></button>
      </div>
    </div>
  </div>
  <div v-else class="flex-1 min-h-0 flex flex-col text-xs">
    <!-- Deathloom fork (mechanic drops, 3 Dec 2026): every league mechanic's drops and div cards, by value -->
    <div class="flex items-center gap-1 px-2 pt-1 shrink-0">
      <button class="ui-tab" :class="{ 'ui-tab-on': view === 'strategies' }" title="Farming strategies by profit per hour" @click="setView('strategies')">Strategies</button>
      <button class="ui-tab" :class="{ 'ui-tab-on': view === 'drops' }" title="What each league mechanic drops (key items and divination cards), how to get it and what it's worth today" @click="setView('drops')">Mechanic drops</button>
    </div>
    <template v-if="view === 'drops'">
      <div class="px-2 py-1 text-gray-400 shrink-0">League mechanics by their most valuable drop at today's poe.ninja prices. Click one for its drops{{ game === 'poe1' ? ', the divination cards only it drops' : '' }} and how to get them.</div>
      <div class="flex-1 min-h-0 overflow-y-auto px-2">
        <div v-if="!mechRows.length" class="text-gray-500 py-1">No mechanic list for this game yet.</div>
        <div v-for="m of mechRows" :key="m.def.id" class="border-t border-gray-700 py-1">
          <button class="w-full flex flex-wrap items-baseline gap-2 text-left" :title="openMech === m.def.id ? 'Hide' : 'Show drops, cards and how to get them'" @click="openMech = openMech === m.def.id ? null : m.def.id">
            <span class="hover:underline"><i class="fas text-gray-500 mr-1" :class="openMech === m.def.id ? 'fa-caret-down' : 'fa-caret-right'" />{{ m.def.name }}</span>
            <span v-if="m.best" class="text-gray-400 truncate">best: {{ m.best.name }}<template v-if="m.best.card"> (card)</template></span>
            <span v-else class="text-gray-500">{{ ninja.initialLoading() ? 'loading prices…' : 'no poe.ninja prices' }}</span>
            <span v-if="m.cards.length" class="text-gray-500">{{ m.cards.length }} card{{ m.cards.length === 1 ? '' : 's' }}</span>
            <span class="ml-auto font-mono text-yellow-300">{{ m.best?.value != null ? money(m.best.value) : '–' }}</span>
          </button>
          <div v-if="openMech === m.def.id" class="mt-1 pl-3 space-y-1 text-gray-300">
            <div><span class="text-gray-500">How to get it:</span> {{ m.def.howTo }}</div>
            <div class="flex flex-wrap items-center gap-1">
              <button v-if="m.def.contentId && hasContent(m.def.contentId)" class="adv-btn" title="Every reward of this content, priced, with how to farm it (Profit → Content value)" @click="openContent(m.def.contentId)"><i class="fas fa-list mr-1" />Content value</button>
              <button v-for="r of strategiesOf(m.def)" :key="r.id" class="adv-btn" :title="`Strategy: ${r.name} (${r.noFigure ? 'no figure yet' : `${money(r.perHour)}/h`})`" @click="showStrategy(r.id)"><i class="fas fa-compass mr-1" />{{ r.name }}</button>
            </div>
            <table v-if="m.drops.length" class="w-full">
              <tr class="text-gray-500"><th class="text-left font-normal">Key drops</th><th class="text-left font-normal pl-2">Type</th><th class="text-left font-normal pl-2">How to get it</th><th class="text-right font-normal">Value</th></tr>
              <tr v-for="d of m.drops" :key="d.name" class="align-top">
                <td class="whitespace-nowrap"><a v-if="d.url" href="#" class="hover:underline" :title="`${d.name} on poe.ninja`" @click.prevent="openUrl(d.url)">{{ d.name }}</a><span v-else>{{ d.name }}</span></td>
                <td class="pl-2 whitespace-nowrap"><item-icon :name="d.name" :ns="d.card ? 'DIVINATION_CARD' : undefined" size="w-5 h-5 mr-1" /><span class="ui-chip" :style="{ '--chip': ITEM_KINDS[d.kind].rgb }">{{ ITEM_KINDS[d.kind].label }}</span></td>
                <td class="pl-2 text-gray-400">{{ d.how }}<div v-if="d.wiki && d.wiki !== d.how" class="text-gray-500"><i class="fas fa-book mr-1" />Wiki: {{ d.wiki }}</div></td>
                <td class="text-right font-mono whitespace-nowrap" :class="d.value == null ? 'text-gray-500' : 'text-yellow-300'" :title="d.value == null ? 'No poe.ninja price' : ''">{{ d.value == null ? '–' : money(d.value) }}</td>
              </tr>
            </table>
            <table v-if="m.cards.length" class="w-full">
              <tr class="text-gray-500"><th class="text-left font-normal">Divination cards (only from here)</th><th class="text-left font-normal pl-2">Type</th><th class="text-left font-normal pl-2">Drops from</th><th class="text-right font-normal">Value</th></tr>
              <tr v-for="d of m.cards" :key="d.name" class="align-top">
                <td class="whitespace-nowrap"><a v-if="d.url" href="#" class="hover:underline" :title="`${d.name} on poe.ninja`" @click.prevent="openUrl(d.url)">{{ d.name }}</a><span v-else>{{ d.name }}</span></td>
                <td class="pl-2 whitespace-nowrap"><item-icon :name="d.name" :ns="d.card ? 'DIVINATION_CARD' : undefined" size="w-5 h-5 mr-1" /><span class="ui-chip" :style="{ '--chip': ITEM_KINDS[d.kind].rgb }">{{ ITEM_KINDS[d.kind].label }}</span></td>
                <td class="pl-2 text-gray-400" :title="d.wiki ? `Our note: ${d.how}` : ''">{{ d.wiki ?? d.how }}</td>
                <td class="text-right font-mono whitespace-nowrap" :class="d.value == null ? 'text-gray-500' : 'text-yellow-300'" :title="d.value == null ? 'No poe.ninja price' : 'One card; Profit → Div card flips shows the full set vs its reward'">{{ d.value == null ? '–' : money(d.value) }}</td>
              </tr>
            </table>
            <div v-else-if="game === 'poe1'" class="text-gray-500">No divination card drops only from {{ m.def.name }}; it drops the general cards any map drops.</div>
          </div>
        </div>
      </div>
      <div class="px-2 py-1 text-gray-500 shrink-0">
        <i class="fas fa-info-circle mr-1" />Prices from poe.ninja.<template v-if="wiki?.drops || wiki?.content"> <a href="#" class="hover:underline" :title="WIKI_LICENCE_URL" @click.prevent="openUrl(WIKI_LICENCE_URL)">{{ WIKI_CREDIT }}</a>.</template><template v-if="game === 'poe1'"> Which cards only drop from a mechanic: checked by hand against the <a href="#" class="hover:underline" @click.prevent="openUrl(WIKI_CARDS)">PoE Wiki</a> ({{ CARDS_UPDATED }}).</template><template v-else> PoE2 has no divination cards.</template> Values are one item at today's price; how often it drops varies.
      </div>
    </template>
    <template v-else>
    <div class="flex flex-wrap items-center gap-2 px-2 py-1 shrink-0">
      <label class="flex items-center gap-1 text-gray-400" title="Hide strategies your build can't run">My build:
        <select v-model="build" class="bg-gray-900 rounded px-1 py-0.5" @change="saveBuild">
          <option value="any">Any (new / weak)</option>
          <option value="mid">Mid budget mapper</option>
          <option value="strong">Strong (bosses, 100 % deli)</option>
        </select>
      </label>
      <span class="text-gray-400" title="From Profit → Currency counter. Cheapest to start prefers what you can afford.">Budget: <span class="text-gray-300">{{ budget > 0 ? money(budget) : 'not set' }}</span></span>
      <span class="ml-auto text-gray-500" :title="`Strategy table: ${table.league}, updated ${table.updated}`">{{ table.league }}</span>
    </div>
    <div v-if="table.unsure" class="px-2 pb-1 text-yellow-500 shrink-0"><i class="fas fa-exclamation-triangle mr-1" />{{ table.unsure }}</div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2">
      <div v-if="!rows.length" class="text-gray-500 py-1">{{ emptyText }}</div>
      <div v-for="r of rows" :key="r.id" :data-strategy="r.id" class="border-t border-gray-700 py-1">
        <div class="flex flex-wrap items-baseline gap-2">
          <button class="text-left hover:underline" :title="open === r.id ? 'Hide details' : 'Show setup and steps'" @click="open = open === r.id ? null : r.id">
            <i class="fas text-gray-500 mr-1" :class="open === r.id ? 'fa-caret-down' : 'fa-caret-right'" /><item-icon v-if="keyItem(r)" :name="keyItem(r)" size="w-5 h-5 mr-1" :title="`Key drop: ${keyItem(r)}`" />{{ r.name }}</button>
          <span v-if="r.mechanic" class="text-gray-500">{{ r.mechanic }}</span>
          <span v-for="l of r.labels" :key="l" class="rounded px-1 bg-gray-900 text-green-300">{{ LABEL_TEXT[l] }}</span>
          <span v-if="r.noFigure" class="ml-auto text-gray-400" :title="basisTitle(r)">no figure yet</span>
          <span v-else class="ml-auto font-mono" :class="r.perHour < 0 ? 'text-red-400' : 'text-yellow-300'" title="Profit per hour: loot minus setup, × maps per hour">{{ money(r.perHour) }}/h</span>
        </div>
        <div class="flex flex-wrap items-baseline gap-x-3 text-gray-400">
          <span :title="r.effort == null ? 'Your own strategy: effort unknown' : 'Effort: prep, build needs, attention, selling'">{{ r.effort == null ? 'effort –' : '★'.repeat(r.effort) + '☆'.repeat(5 - r.effort) }}</span>
          <span v-if="!r.noFigure" title="Profit per map">{{ money(r.perMap) }}/map</span>
          <span title="Setup per map (Threads, tablets, orbs…) at today's prices">cost {{ money(r.cost) }}/map</span>
          <span v-if="!r.noFigure" :title="`Maps per hour (${r.basis === 'yours' ? 'your average' : 'guide estimate'})`">{{ r.mapsPerHour.toFixed(0) }} maps/h</span>
          <span :class="r.affordable === false ? 'text-red-400' : ''" :title="`One-off buys + ${START_MAPS} maps of setup`">start {{ money(r.start) }}</span>
          <span :class="r.basis === 'yours' ? 'text-green-300' : 'text-gray-500'" :title="basisTitle(r)">{{ basisText(r) }}</span>
          <span v-if="r.perHour < 0 && r.basis !== 'yours'" class="text-red-400" title="At today's poe.ninja prices the Threads and orbs cost more than the drops this list counts. Only the listed drops are priced (not general map loot), so it may still pay if you get more per map: your own runs will tell after the first maps.">loses at today's prices</span>
          <span v-if="r.missing.length" class="text-gray-500" :title="`No poe.ninja price, not counted: ${r.missing.join(', ')}`">({{ r.missing.length }} unpriced)</span>
          <button class="adv-btn ml-auto" :title="startTitle(r)" @click="startRun(r)"><i class="fas fa-play mr-1" />Start run</button>
        </div>
        <!-- atlas trees: always shown, own row so it stands out (Gerhard, beta feedback 3 Dec) -->
        <div v-if="r.def && (r.def.trees?.length || canMakeTree(r))" class="mt-1 flex flex-wrap items-center gap-1 rounded border border-gray-700 bg-gray-900 px-1.5 py-1">
          <span class="text-gray-400 mr-1"><i class="fas fa-project-diagram mr-1" />Atlas tree</span>
          <button v-if="canMakeTree(r)" class="adv-btn adv-btn-primary" :title="makeTitle(r)" @click="makeTree(r)"><i class="fas fa-magic mr-1" />Make tree</button>
          <button v-for="l of r.def.trees ?? []" :key="l.url" class="rounded-full border border-gray-600 bg-gray-800 hover:bg-gray-700 hover:border-gray-400 px-2 py-0.5 text-gray-200" :title="`${l.label} by ${l.by}, on ${l.site}${l.likes ? ` (${l.likes} likes)` : ''}. Opens in your browser.`" @click="openUrl(l.url)"><i class="fas fa-external-link-alt mr-1 text-gray-500" />{{ l.label }} <span class="text-gray-400">· {{ l.by }}</span></button>
          <span v-if="treeMsg[r.id]" class="w-full" :class="treeMsg[r.id].startsWith('!') ? 'text-red-400' : 'text-green-300'">{{ treeMsg[r.id].replace(/^!/, '') }}</span>
        </div>
        <div v-if="open === r.id && r.def" class="mt-1 pl-3 space-y-0.5 text-gray-300">
          <div><span class="text-gray-500">Loot:</span> {{ r.def.loot }}</div>
          <div><span class="text-gray-500">Atlas:</span> {{ r.def.atlas }}</div>
          <div><span class="text-gray-500">Per map:</span> {{ [itemsText(r.def.perMap), r.def.costNote ? `${r.def.costNote} ≈ ${r.def.costDivPerMap} div` : ''].filter(Boolean).join(', ') || 'nothing' }}</div>
          <div v-if="r.def.startup.length"><span class="text-gray-500">Buy first:</span> {{ itemsText(r.def.startup) }}</div>
          <div v-if="r.def.drops.length"><span class="text-gray-500">Drops/map (estimate):</span> {{ itemsText(r.def.drops) }}</div>
          <ul class="list-disc pl-4"><li v-for="(p, i) of r.def.prep" :key="i">{{ p }}</li></ul>
          <div v-if="mechOf(r)"><button class="adv-btn" :title="`What ${mechName(r)} drops (key items and divination cards), how to get it and what it's worth`" @click="showMechanicOf(r)"><i class="fas fa-gem mr-1" />{{ mechName(r) }} drops{{ game === 'poe1' ? ' & cards' : '' }}</button></div>
          <div v-if="r.def.guides?.length" class="flex flex-wrap items-center gap-1"><span class="text-gray-500 mr-1">Guides:</span>
            <button v-for="g of r.def.guides" :key="g.url" class="rounded-full border border-gray-600 bg-gray-800 hover:bg-gray-700 hover:border-gray-400 px-2 py-0.5 text-gray-200" :title="`${g.label} by ${g.by}, on ${g.site}. Opens in your browser.`" @click="openUrl(g.url)"><i class="fas fa-external-link-alt mr-1 text-gray-500" />{{ g.label }} <span class="text-gray-400">· {{ g.by }}</span></button>
          </div>
          <div class="text-gray-500">Sources:
            <a v-for="(s, i) of r.def.sources" :key="s" href="#" class="hover:underline mr-2" @click.prevent="openUrl(s)">{{ hostOf(s) }}{{ i < r.def.sources.length - 1 ? ',' : '' }}</a>
          </div>
        </div>
      </div>
    </div>
    <div class="px-2 py-1 text-gray-500 shrink-0">
      <i class="fas fa-info-circle mr-1" />Prices from poe.ninja. Drop rates and maps per hour are community estimates from public guides; after {{ OWN_RUNS_MIN }} maps of a strategy in Farming (Start run sets it) your own numbers replace them.
    </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { gameKey } from '../game-storage'
import { useMarket } from '../market-history/use-market'
import {
  FARM_RUNS_KEY, FARM_SETUPS_KEY, FARM_STRATEGY_KEY, farmingStats, loadFarmRuns, loadSetups, mergeRuns, runsFromSession,
  saveSetups, saveStrategy, setupCost
} from '../market-history/market-tools'
import { PLAY_SESSION_KEY, loadMapCost, loadPlaySession } from '../companion/play-session'
import { COUNTER_KEY, counterTotal, loadCounter } from './money'
import { strategyTable, type StrategyItem } from './strategy-table'
import { openView } from '../help/help-nav'
import { CONTENT_TABLES } from '../content-value/content-value'
import { openContent } from '../content-value/content-nav'
import { CARDS_UPDATED, WIKI_CARDS, mechanicFor, mechanicRows, mechanicTable, type MechanicDef } from './mechanic-drops'
import { loadWikiSources, WIKI_CREDIT, WIKI_LICENCE_URL, type WikiSources } from '@/web/price-check/drop-info/wiki-content'
import { ITEM_KINDS } from '../content-value/item-kind'
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { LABEL_TEXT, OWN_RUNS_MIN, START_MAPS, adviseStrategies, topThree, type AdvisorRow, type BuildLevel } from './strategy-advisor'

const props = defineProps<{ compact?: boolean }>()
const { money, league, divine, itemPrice, ninja, all } = useMarket()
ninja.queuePricesFetch()

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
const table = computed(() => strategyTable(game.value))

const BUILD_KEY = 'deathloom.advisor-build.v1'
const build = ref<BuildLevel>((() => {
  try {
    const v = localStorage.getItem(BUILD_KEY)
    return v === 'any' || v === 'mid' || v === 'strong' ? v : 'mid'
  } catch { return 'mid' }
})())
function saveBuild () { try { localStorage.setItem(BUILD_KEY, build.value) } catch {} }

// the player's own runs (this league), the same numbers Farming shows
const archived = shallowRef(loadFarmRuns())
const session = shallowRef(loadPlaySession())
const counter = shallowRef(loadCounter())
function reload () {
  archived.value = loadFarmRuns()
  session.value = loadPlaySession()
  counter.value = loadCounter()
}
function onStorage (e: StorageEvent) {
  if (e.key === gameKey(FARM_RUNS_KEY) || e.key === gameKey(PLAY_SESSION_KEY) || e.key === gameKey(COUNTER_KEY)) reload()
}
const timer = setInterval(() => { if (!document.hidden) reload() }, 60_000)
onMounted(() => { window.addEventListener('storage', onStorage) })
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  clearInterval(timer)
})

const own = computed(() => {
  const runs = mergeRuns(archived.value, runsFromSession(session.value.maps, loadMapCost(), league.value ?? undefined, loadSetups()))
    .filter(r => !r.league || r.league === league.value)
  return farmingStats(runs, 'strategy')
})
const budget = computed(() => counterTotal(counter.value, itemPrice).chaos)

const rows = computed(() => adviseStrategies({
  strategies: table.value.strategies,
  price: itemPrice,
  divine: divine.value,
  own: own.value,
  budget: budget.value,
  build: props.compact ? 'strong' : build.value
}))
const top = computed(() => topThree(rows.value))
const open = ref<string | null>(null)

// Deathloom fork (mechanic drops, 3 Dec 2026): Strategies | Mechanic drops
const VIEW_KEY = 'deathloom.advisor-view.v1'
const view = ref<'strategies' | 'drops'>((() => {
  try { return localStorage.getItem(VIEW_KEY) === 'drops' ? 'drops' : 'strategies' } catch { return 'strategies' }
})())
function setView (v: 'strategies' | 'drops') {
  view.value = v
  try { localStorage.setItem(VIEW_KEY, v) } catch {}
}
const mechDefs = computed(() => mechanicTable(game.value))
// Deathloom fork: wiki drop sources (refreshed daily by the app, bundled copy as fallback)
const wiki = shallowRef<WikiSources | null>(null)
watch(game, (g) => { loadWikiSources(g).then(w => { if (game.value === g) wiki.value = w }) }, { immediate: true })
const mechRows = computed(() => view.value === 'drops' ? mechanicRows(mechDefs.value, all.value, wiki.value) : [])
const openMech = ref<string | null>(null)
function mechOf (r: AdvisorRow) { return r.mechanic ? mechanicFor(mechDefs.value, r.mechanic) : null }
function strategiesOf (m: MechanicDef) { return rows.value.filter(r => r.def && mechanicFor(mechDefs.value, r.mechanic)?.id === m.id) }
function hasContent (id: string) { return CONTENT_TABLES[game.value].some(d => d.id === id) }
function mechName (r: AdvisorRow) { return mechOf(r)?.name ?? '' }
function showMechanicOf (r: AdvisorRow) {
  const m = mechOf(r)
  if (!m) return
  setView('drops')
  openMech.value = m.id
}
function showStrategy (id: string) {
  setView('strategies')
  open.value = id
  nextTick(() => { document.querySelector(`[data-strategy="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }) }).catch(() => {})
}

const emptyText = computed(() => table.value.strategies.length
  ? (ninja.initialLoading() ? 'Loading prices from poe.ninja…' : 'No priced strategy for this build yet.')
  : `No strategy table for this game yet (${table.value.league}). Your own strategies show here after ${OWN_RUNS_MIN} maps in Farming.`)

function basisText (r: AdvisorRow) {
  if (r.basis !== 'yours' && r.def?.figures) return r.def.figures.label
  return r.basis === 'yours' ? `yours (${r.maps})` : r.basis === 'source' ? 'estimate' : 'rough guess'
}
function basisTitle (r: AdvisorRow) {
  if (r.basis === 'yours') return `Your own ${r.maps} maps of this strategy (Farming, this league)`
  const mine = r.maps ? ` You have ${r.maps} map${r.maps === 1 ? '' : 's'}; ${OWN_RUNS_MIN} replace the estimate.` : ''
  if (r.def?.figures) return r.def.figures.note + mine
  return (r.basis === 'source' ? 'Community estimate from the linked guides.' : 'Rough estimate: the guides gave no numbers.') + mine
}
// the strategy's most valuable drop per map at today's prices (first drop if none priced)
function keyItem (r: AdvisorRow): string | undefined {
  const drops = r.def?.drops ?? []
  let best: StrategyItem | undefined
  let bestValue = -1
  for (const d of drops) {
    const v = (itemPrice(d.name) ?? 0) * d.qty
    if (v > bestValue) { best = d; bestValue = v }
  }
  return best?.name
}
function itemsText (items: StrategyItem[]) {
  return items.map(i => `${i.qty}× ${i.name}`).join(', ')
}
function hostOf (url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}
function openUrl (url: string) { window.open(url) }
// Deathloom fork (atlas trees, 3 Dec 2026): "Make tree" builds the strategy's atlas
// tree with the ready-made tree generator (GGG's atlas data only), saves it as an
// atlas build and opens Mapping → Atlas tree. PoE1 only for now (PoE2's atlas has
// no generator yet: links only). Loaded on click so the atlas data isn't in Profit.
const treeMsg = ref<Record<string, string>>({})
function canMakeTree (r: AdvisorRow) {
  return game.value === 'poe1' && !!r.def?.atlasTree?.contents.length
}
function makeTitle (r: AdvisorRow) {
  return `Build an atlas tree for "${r.name}" from its mechanics plus map sustain, save it to your atlas builds and open it (Mapping → Atlas tree)`
}
async function makeTree (r: AdvisorRow) {
  const contents = r.def?.atlasTree?.contents
  if (!contents?.length) return
  try {
    await (await import('../atlas/atlas-latest')).loadLatestAtlas()
    const [{ generateAtlas }, { addBuild }] = await Promise.all([import('../atlas/atlas-generator'), import('../atlas/atlas-store')])
    const res = generateAtlas({ contents, sustain: true, budget: 0 })
    addBuild(`${r.name} (advisor)`, res.code)
    treeMsg.value = { ...treeMsg.value, [r.id]: `Saved "${r.name} (advisor)": ${res.points} points, ${res.notables.length} notables.${res.missed.length ? ` Didn't fit: ${res.missed.join(', ')}.` : ''}` }
    openView('mapping/atlas')
  } catch (e) {
    treeMsg.value = { ...treeMsg.value, [r.id]: `!Couldn't make the tree: ${(e as Error).message}` }
  }
}
function startTitle (r: AdvisorRow) {
  return `Farm "${r.name}": sets Farming's strategy (and its cost per map, if you haven't set one) so your maps are counted for it`
}
// sets Farming's "Farming now" label, and the strategy's per-map setup if it has none
function startRun (r: AdvisorRow) {
  saveStrategy(r.name)
  if (r.def?.perMap.length) {
    const all = loadSetups()
    const cur = all[r.name]
    if (!cur || (!cur.items.length && !cur.extra)) {
      const items = r.def.perMap.map(i => ({ ...i }))
      all[r.name] = { items, extra: 0, chaos: setupCost({ items, extra: 0 }, itemPrice).chaos, at: Date.now() }
      saveSetups(all)
    }
  }
  // the Farming view in this window listens for these
  try {
    window.dispatchEvent(new StorageEvent('storage', { key: FARM_STRATEGY_KEY }))
    window.dispatchEvent(new StorageEvent('storage', { key: gameKey(FARM_SETUPS_KEY) }))
  } catch {}
}
</script>

<style lang="postcss" scoped>
/* own button look (the shared .ui-btn style only loads with menus): clearly clickable */
.adv-btn {
  display: inline-flex; align-items: center; min-height: 1.5rem; padding: 0 0.6rem; border-radius: 0.25rem;
  background: rgb(var(--g-700)); color: rgb(var(--g-100)); box-shadow: inset 0 0 0 1px rgb(var(--g-500) / 0.6); white-space: nowrap;
}
.adv-btn:hover { background: rgb(var(--g-600)); }
.adv-btn-primary { background: rgb(var(--accent) / 0.4); box-shadow: inset 0 0 0 1px rgb(var(--accent)); font-weight: 600; }
.adv-btn-primary:hover { background: rgb(var(--accent) / 0.6); }
</style>
