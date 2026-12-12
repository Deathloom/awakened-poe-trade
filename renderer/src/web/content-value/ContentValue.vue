<template>
  <!-- Deathloom fork (Content value, 3 Dec 2026): what each content's rewards are worth
       today and how to get them, sorted by profit. Data per content in content-value.ts. -->
  <div class="flex-1 min-h-0 flex flex-col">
    <div v-if="!defs.length" class="p-2 text-gray-400"><i class="fas fa-info-circle mr-1" />{{ POE2_NOTE }}</div>
    <template v-else>
      <!-- look pass (3 Dec 2026): content as tabs, value/profit/verdict on every row
           without opening it, sortable column headers, rows capped in width so the
           numbers sit next to the names on a wide window -->
      <div class="flex flex-wrap items-center gap-1 px-2 pt-1.5 pb-1 shrink-0">
        <template v-if="defs.length > 1">
          <button v-for="d of defs" :key="d.id" class="ui-tab" :class="{ 'ui-tab-on': def.id === d.id }"
            :title="d.summary" @click="contentId = d.id; open = null">{{ d.name }}</button>
        </template>
        <span v-else class="text-gray-300">{{ def.name }}</span>
        <button class="ui-btn ui-btn-quiet ml-auto" :class="{ 'ui-btn-on': showFarm }" title="How to farm it" @click="showFarm = !showFarm"><i class="fas fa-route mr-1" />How to farm</button>
      </div>
      <div class="flex items-center gap-2 px-2 pb-1 shrink-0">
        <input v-model="query" class="flex-1 min-w-0 max-w-md bg-gray-900 rounded px-1" placeholder="Search a reward or tier (e.g. divine, Deafening, splinter)" spellcheck="false" maxlength="80">
        <span v-if="best" class="truncate text-gray-400" :title="best.howTo">
          <i class="fas fa-crown mr-1 cv-gold" />Best now: <span class="text-gray-200">{{ best.label }}</span>
          <span class="font-mono text-green-400 ml-1">{{ best.costNote ? '≤ ' : '+' }}{{ money(best.profit!) }}</span>
          <span class="text-gray-500 ml-1">· {{ worth }} of {{ shown.length }} worth doing</span>
        </span>
      </div>
      <!-- item type tags (3 Dec 2026): filter by what the reward is -->
      <div v-if="kinds.length > 1" class="flex flex-wrap items-center gap-1 px-2 pb-1 shrink-0">
        <span class="text-gray-500 mr-0.5">Type:</span>
        <button class="ui-chip" :class="kind ? 'ui-chip-off' : 'ui-chip-on'" title="Show every type" @click="kind = null">All {{ allRows.length }}</button>
        <button v-for="k of kinds" :key="k.kind" class="ui-chip" :class="kind === k.kind ? 'ui-chip-on' : kind ? 'ui-chip-off' : ''"
          :style="{ '--chip': ITEM_KINDS[k.kind].rgb }" :title="kind === k.kind ? 'Show every type' : `Only ${ITEM_KINDS[k.kind].label} rows`"
          @click="kind = kind === k.kind ? null : k.kind">{{ ITEM_KINDS[k.kind].label }} {{ k.count }}</button>
      </div>
      <div v-if="showFarm" class="mx-2 mb-1 px-2 py-1 rounded bg-gray-900 text-gray-400 shrink-0 max-w-4xl">
        <div class="text-gray-300">{{ def.summary }}</div>
        <ol class="list-decimal ml-4">
          <li v-for="(s, i) of def.farm" :key="i">{{ s }}</li>
        </ol>
      </div>
      <div class="flex-1 min-h-0 overflow-y-auto px-2">
        <table class="w-full max-w-4xl cv-table">
          <thead>
            <tr class="cv-head">
              <th class="text-left">
                <button :class="{ 'cv-sorted': sort === 'name' }" title="Sort by name" @click="sort = 'name'">Reward<i v-if="sort === 'name'" class="fas fa-sort-alpha-down ml-1" /></button>
              </th>
              <th class="text-left" title="What the reward is (from its poe.ninja category)">Type</th>
              <th class="text-left" title="Profit at a glance: Great ≥ 1 div, Good ≥ 0.2 div, Small &gt; 0, Skip ≤ 0">Verdict</th>
              <th class="text-right" title="Tier shown on the item">Tier</th>
              <th class="text-right" title="poe.ninja value of what you get (cheapest listed version)">
                <button :class="{ 'cv-sorted': sort === 'reward' }" title="Sort by value" @click="sort = 'reward'">Value<i v-if="sort === 'reward'" class="fas fa-caret-down ml-1" /></button>
              </th>
              <th class="text-right" title="poe.ninja value of what you put in">Cost</th>
              <th class="text-right" title="Value − cost. ≤: part of the cost isn’t counted (e.g. an Ultimatum’s sacrifice) or the result is random, so the real gain can be lower">
                <button :class="{ 'cv-sorted': sort === 'profit' }" title="Sort by profit" @click="sort = 'profit'">Profit<i v-if="sort === 'profit'" class="fas fa-caret-down ml-1" /></button>
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(r, i) of shown" :key="r.id">
              <tr class="cv-row" :class="[`cv-${verdict(r)}`, { 'cv-open': open === r.id, 'cv-alt': i % 2 === 1 }]" @click="open = open === r.id ? null : r.id">
                <td class="max-w-0 w-full">
                  <div class="truncate">
                    <i class="fas fa-fw text-gray-500" :class="open === r.id ? 'fa-caret-down' : 'fa-caret-right'" />
                    <a v-if="r.url" href="#" class="hover:underline" :title="`${r.reward[0]?.name} on poe.ninja`" @click.prevent.stop="openUrl(r.url)">{{ r.label }}</a>
                    <span v-else>{{ r.label }}</span>
                  </div>
                </td>
                <td class="whitespace-nowrap"><item-icon :name="r.reward[0]?.name" size="w-5 h-5 mr-1" /><span class="ui-chip" :style="{ '--chip': ITEM_KINDS[r.kind].rgb }">{{ ITEM_KINDS[r.kind].label }}</span></td>
                <td class="whitespace-nowrap"><span class="cv-pill" :title="VERDICT_TITLE[verdict(r)]">{{ VERDICT_LABEL[verdict(r)] }}</span></td>
                <td class="text-right text-gray-400 whitespace-nowrap">{{ r.tier ?? '' }}</td>
                <td class="text-right font-mono whitespace-nowrap" :title="r.rewardNote ?? missingTitle(r)">{{ r.rewardValue == null ? '–' : money(r.rewardValue) }}</td>
                <td class="text-right font-mono whitespace-nowrap text-gray-400" :title="r.costNote ?? ''">{{ r.costNote && !r.cost.length ? '?' : r.costValue == null ? '–' : r.costValue === 0 ? '–' : money(r.costValue) }}</td>
                <td class="text-right font-mono whitespace-nowrap cv-profit">
                  <span v-if="r.profit != null && r.profit > 0 && maxProfit > 0" class="cv-bar" :style="{ width: `${Math.max(4, Math.round(100 * r.profit / maxProfit))}%` }" />
                  <span class="relative" :class="r.profit == null ? 'text-gray-500' : r.profit > 0 ? 'text-green-400' : 'text-gray-400'">
                    {{ r.profit == null ? '–' : `${r.costNote ? '≤ ' : r.profit > 0 ? '+' : ''}${money(r.profit)}` }}</span>
                </td>
              </tr>
              <tr v-if="open === r.id" class="cv-detail">
                <td colspan="7" class="pl-5 pb-1.5 pt-0.5 text-gray-400">
                  <div>{{ r.howTo }}</div>
                  <div v-if="r.wiki" class="text-gray-500"><i class="fas fa-book mr-1" />Wiki: {{ r.wiki }}</div>
                  <div v-if="r.costNote" class="text-gray-500">Cost: {{ r.costNote }}</div>
                  <div v-else-if="r.cost.length" class="text-gray-500">Costs: {{ r.cost.map(c => `${c.name} x${c.qty}`).join(', ') }}</div>
                  <div v-if="r.rewardNote" class="text-gray-500">Reward: {{ r.rewardNote }}</div>
                  <div v-if="r.missing.length" class="text-gray-500">No poe.ninja price: {{ r.missing.join(', ') }}</div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
        <div v-if="!shown.length" class="text-gray-500 py-1">Nothing matches.</div>
      </div>
      <div class="px-2 py-1 text-gray-500 shrink-0">
        <i class="fas fa-info-circle mr-1" />Rows from public guides ({{ def.updated }}; check each league):
        <template v-for="(s, i) of def.sources" :key="s.url"><a href="#" class="hover:underline" @click.prevent="openUrl(s.url)">{{ s.label }}</a><template v-if="i < def.sources.length - 1">, </template></template>.
        Priced live with poe.ninja. {{ def.hint ?? 'Click a row for how to get it, or a column name to sort.' }}
        <template v-if="wiki?.drops || wiki?.content">
          <a href="#" class="hover:underline" :title="WIKI_LICENCE_URL" @click.prevent="openUrl(WIKI_LICENCE_URL)">{{ WIKI_CREDIT }}</a>.
        </template>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { loadWikiSources, WIKI_CREDIT, WIKI_LICENCE_URL, type WikiSources } from '@/web/price-check/drop-info/wiki-content'
import type { NinjaListing } from '@/web/background/Prices'
import { AppConfig } from '@/web/Config'
import { contentFocus } from './content-nav'
import { CONTENT_TABLES, POE2_NOTE, valueRows, sortContentRows, filterContentRows, verdictOf, type ContentSort, type ValuedRow, type Verdict } from './content-value'
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { ITEM_KINDS, kindCounts, type ItemKind } from './item-kind'

const props = defineProps<{ items: NinjaListing[], money: (chaos: number) => string, divine?: number | null }>()
const money = props.money

const defs = computed(() => CONTENT_TABLES[AppConfig().game === 'poe2' ? 'poe2' : 'poe1'])
const contentId = ref(contentFocus.value ?? '')
// the Advisor's "Content value" button picks the content
watch(contentFocus, (id) => { if (id) contentId.value = id })
const def = computed(() => defs.value.find(d => d.id === contentId.value) ?? defs.value[0])

const SORT_KEY = 'deathloom.content-value-sort.v1'
const sort = ref<ContentSort>((() => {
  try { const v = localStorage.getItem(SORT_KEY); return (['profit', 'reward', 'name'] as const).find(s => s === v) ?? 'profit' } catch { return 'profit' }
})())
watch(sort, (v) => { try { localStorage.setItem(SORT_KEY, v) } catch {} })
const query = ref('')
const showFarm = ref(false)
const open = ref<string | null>(null)

const kind = ref<ItemKind | null>(null)
watch(contentId, () => { kind.value = null })
// Deathloom fork: drop sources from the community wiki (refreshed daily by the app)
const wiki = shallowRef<WikiSources | null>(null)
watch(() => AppConfig().game, (g) => {
  const game = g === 'poe2' ? 'poe2' : 'poe1'
  loadWikiSources(game).then(w => { if ((AppConfig().game === 'poe2' ? 'poe2' : 'poe1') === game) wiki.value = w })
}, { immediate: true })
const allRows = computed(() => def.value ? valueRows(def.value, props.items, wiki.value) : [])
const kinds = computed(() => kindCounts(allRows.value.map(r => r.kind)))
const shown = computed(() => sortContentRows(filterContentRows(allRows.value, query.value, kind.value), sort.value))
const VERDICT_LABEL: Record<Verdict, string> = { great: 'Great', good: 'Good', small: 'Small', skip: 'Skip', unknown: '?' }
const VERDICT_TITLE: Record<Verdict, string> = {
  great: 'Profit of 1 divine or more',
  good: 'Profit of 0.2 divine or more',
  small: 'Some profit, under 0.2 divine',
  skip: 'Costs as much as it gives, or more',
  unknown: 'No poe.ninja price for part of it'
}
function verdict (r: ValuedRow): Verdict { return verdictOf(r, props.divine) }
const maxProfit = computed(() => Math.max(0, ...shown.value.map(r => r.profit ?? 0)))
const best = computed(() => {
  let top: ValuedRow | null = null
  for (const r of shown.value) if (r.profit != null && r.profit > 0 && (!top || r.profit > top.profit!)) top = r
  return top
})
const worth = computed(() => shown.value.filter(r => r.profit != null && r.profit > 0).length)
function missingTitle (r: { missing: string[] }) { return r.missing.length ? `No poe.ninja price: ${r.missing.join(', ')}` : '' }
function openUrl (url: string) { window.open(url) }
</script>

<style lang="postcss" scoped>
.cv-table { border-collapse: separate; border-spacing: 0; }
.cv-head th {
  position: sticky; top: 0; z-index: 1;
  padding: 0.2rem 0.5rem 0.2rem 0;
  background: rgb(var(--g-800));
  border-bottom: 1px solid rgb(var(--g-600));
  color: rgb(var(--g-500));
  font-weight: 600; font-size: 0.68rem; letter-spacing: 0.05em; text-transform: uppercase; white-space: nowrap;
}
.cv-head th:last-child { padding-right: 0.25rem; }
/* column dividers (3 Dec 2026): every column framed so the numbers don't run together */
.cv-head th + th, .cv-row td + td { padding-left: 0.5rem; border-left: 1px solid rgb(var(--g-600) / 0.55); }
.cv-head th:first-child { padding-left: 0.25rem; }
.cv-head button { text-transform: inherit; letter-spacing: inherit; font-weight: inherit; }
.cv-head button:hover { color: rgb(var(--g-200)); }
.cv-head .cv-sorted { color: rgb(var(--accent)); }
.cv-row { cursor: pointer; }
.cv-row td { padding: 0.15rem 0.5rem 0.15rem 0; border-bottom: 1px solid rgb(var(--g-700) / 0.6); vertical-align: middle; }
.cv-row td:first-child { padding-left: 0.25rem; box-shadow: inset 3px 0 0 var(--cv-c, transparent); }
.cv-row td:last-child { padding-right: 0.25rem; }
.cv-alt td { background: rgb(var(--g-900) / 0.25); }
.cv-row:hover td, .cv-open td { background: rgb(var(--g-700) / 0.7); }
.cv-detail td { background: rgb(var(--g-900) / 0.45); border-bottom: 1px solid rgb(var(--g-700) / 0.6); }
.cv-pill {
  display: inline-block; min-width: 3.2rem; text-align: center;
  padding: 0 0.4rem; border-radius: 9999px; font-size: 0.68rem; line-height: 1.1rem;
  color: var(--cv-c, rgb(var(--g-400))); background: var(--cv-bg, rgb(var(--g-700) / 0.6));
  box-shadow: inset 0 0 0 1px var(--cv-c, rgb(var(--g-600)));
}
.cv-great { --cv-c: rgb(74 222 128); --cv-bg: rgb(34 197 94 / 0.18); }
.cv-good { --cv-c: rgb(163 230 53); --cv-bg: rgb(132 204 22 / 0.14); }
.cv-small { --cv-c: rgb(250 204 21); --cv-bg: rgb(234 179 8 / 0.12); }
.cv-skip { --cv-c: rgb(248 113 113 / 0.85); --cv-bg: rgb(239 68 68 / 0.1); }
.cv-unknown .cv-pill { box-shadow: inset 0 0 0 1px rgb(var(--g-600)); }
.cv-profit { position: relative; min-width: 5.5rem; }
.cv-bar {
  position: absolute; right: 0.25rem; top: 20%; bottom: 20%;
  border-radius: 2px; background: var(--cv-c, rgb(74 222 128)); opacity: 0.16; pointer-events: none;
}
.cv-gold { color: rgb(var(--accent)); }
</style>
