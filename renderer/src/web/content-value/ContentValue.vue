<template>
  <!-- Deathloom fork (Content value, 3 Dec 2026): what each content's rewards are worth
       today and how to get them, sorted by profit. Data per content in content-value.ts. -->
  <div class="flex-1 min-h-0 flex flex-col">
    <div v-if="!defs.length" class="p-2 text-gray-400"><i class="fas fa-info-circle mr-1" />{{ POE2_NOTE }}</div>
    <template v-else>
      <div class="flex flex-wrap items-center gap-1 px-2 py-1 shrink-0">
        <select v-if="defs.length > 1" v-model="contentId" class="bg-gray-900 rounded px-1" title="Content">
          <option v-for="d of defs" :key="d.id" :value="d.id">{{ d.name }}</option>
        </select>
        <span v-else class="text-gray-300">{{ def.name }}</span>
        <input v-model="query" class="flex-1 min-w-0 bg-gray-900 rounded px-1" placeholder="Search a reward or tier (e.g. divine, Deafening, splinter)" spellcheck="false" maxlength="80">
        <select v-model="sort" class="bg-gray-900 rounded px-1" title="Sort">
          <option value="profit">Most profit</option>
          <option value="reward">Reward value</option>
          <option value="name">Name</option>
        </select>
        <button class="ui-btn ui-btn-quiet" :class="{ 'ui-btn-on': showFarm }" title="How to farm it" @click="showFarm = !showFarm"><i class="fas fa-route mr-1" />How to farm</button>
      </div>
      <div v-if="showFarm" class="px-2 pb-1 text-gray-400 shrink-0">
        <div class="text-gray-300">{{ def.summary }}</div>
        <ol class="list-decimal ml-4">
          <li v-for="(s, i) of def.farm" :key="i">{{ s }}</li>
        </ol>
      </div>
      <div class="flex-1 min-h-0 overflow-y-auto px-2">
        <table class="w-full">
          <tr class="text-gray-500 sticky top-0 bg-gray-800">
            <th class="text-left font-normal">Reward</th>
            <th class="text-right font-normal pr-2" title="Tier shown on the item">Tier</th>
            <th class="text-right font-normal pr-2" title="poe.ninja value of what you get (cheapest listed version)">Value</th>
            <th class="text-right font-normal pr-2" title="poe.ninja value of what you put in">Cost</th>
            <th class="text-right font-normal" title="Value − cost. ≤: part of the cost isn’t counted (e.g. an Ultimatum’s sacrifice) or the result is random, so the real gain can be lower">Profit</th>
          </tr>
          <template v-for="r of shown" :key="r.id">
            <tr class="hover:bg-gray-700 align-top cursor-pointer" @click="open = open === r.id ? null : r.id">
              <td class="max-w-0 w-full">
                <div class="truncate">
                  <i class="fas fa-fw text-gray-500" :class="open === r.id ? 'fa-caret-down' : 'fa-caret-right'" />
                  <a v-if="r.url" href="#" class="hover:underline" :title="`${r.reward[0]?.name} on poe.ninja`" @click.prevent.stop="openUrl(r.url)">{{ r.label }}</a>
                  <span v-else>{{ r.label }}</span>
                </div>
              </td>
              <td class="text-right pr-2 text-gray-400 whitespace-nowrap">{{ r.tier ?? '' }}</td>
              <td class="text-right pr-2 font-mono whitespace-nowrap" :title="r.rewardNote ?? missingTitle(r)">{{ r.rewardValue == null ? '–' : money(r.rewardValue) }}</td>
              <td class="text-right pr-2 font-mono whitespace-nowrap" :title="r.costNote ?? ''">{{ r.costNote && !r.cost.length ? '?' : r.costValue == null ? '–' : money(r.costValue) }}</td>
              <td class="text-right font-mono whitespace-nowrap" :class="r.profit == null ? 'text-gray-500' : r.profit > 0 ? 'text-green-400' : 'text-gray-400'">
                {{ r.profit == null ? '–' : `${r.costNote ? '≤ ' : r.profit > 0 ? '+' : ''}${money(r.profit)}` }}</td>
            </tr>
            <tr v-if="open === r.id">
              <td colspan="5" class="pl-5 pb-1 text-gray-400">
                <div>{{ r.howTo }}</div>
                <div v-if="r.costNote" class="text-gray-500">Cost: {{ r.costNote }}</div>
                <div v-else-if="r.cost.length" class="text-gray-500">Costs: {{ r.cost.map(c => `${c.name} x${c.qty}`).join(', ') }}</div>
                <div v-if="r.rewardNote" class="text-gray-500">Reward: {{ r.rewardNote }}</div>
                <div v-if="r.missing.length" class="text-gray-500">No poe.ninja price: {{ r.missing.join(', ') }}</div>
              </td>
            </tr>
          </template>
        </table>
        <div v-if="!shown.length" class="text-gray-500 py-1">Nothing matches.</div>
      </div>
      <div class="px-2 py-1 text-gray-500 shrink-0">
        <i class="fas fa-info-circle mr-1" />Rows from public guides ({{ def.updated }}; check each league):
        <template v-for="(s, i) of def.sources" :key="s.url"><a href="#" class="hover:underline" @click.prevent="openUrl(s.url)">{{ s.label }}</a><template v-if="i < def.sources.length - 1">, </template></template>.
        Priced live with poe.ninja. {{ def.hint ?? 'Click a row for how to get it.' }}
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { NinjaListing } from '@/web/background/Prices'
import { AppConfig } from '@/web/Config'
import { contentFocus } from './content-nav'
import { CONTENT_TABLES, POE2_NOTE, valueRows, sortContentRows, filterContentRows, type ContentSort } from './content-value'

const props = defineProps<{ items: NinjaListing[], money: (chaos: number) => string }>()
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

const shown = computed(() => def.value
  ? sortContentRows(filterContentRows(valueRows(def.value, props.items), query.value), sort.value)
  : [])
function missingTitle (r: { missing: string[] }) { return r.missing.length ? `No poe.ninja price: ${r.missing.join(', ')}` : '' }
function openUrl (url: string) { window.open(url) }
</script>
