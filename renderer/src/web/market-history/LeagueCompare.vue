<template>
  <!-- Deathloom fork (backlog #32): this league's day N against past leagues' day N -->
  <div class="text-xs py-1">
    <div v-if="loading" class="text-gray-500"><i class="fas fa-circle-notch fa-spin mr-1" />Loading poe.ninja history for {{ loading }}…</div>
    <div v-else-if="error" class="text-gray-400">{{ error }}</div>
    <template v-else-if="result">
      <div class="text-gray-400 mb-0.5">Day {{ result.day + 1 }} of {{ league }}<template v-if="result.now != null">: {{ money(result.now) }}</template>. Past leagues on the same day:</div>
      <table class="w-full">
        <tr class="text-gray-500">
          <th class="text-left font-normal">League</th>
          <th class="text-right font-normal" :title="`Day ${result.day + 1} of that league`">That day</th>
          <th class="text-right font-normal" title="A week later in that league">+7 days</th>
          <th class="text-right font-normal" title="Change over that week">Week</th>
          <th class="text-right font-normal" title="Its last price on poe.ninja (end of the league)">End</th>
        </tr>
        <tr v-for="r of result.rows" :key="r.league">
          <td class="text-gray-300">{{ r.league }} <span class="text-gray-600">({{ r.days }} days)</span></td>
          <td class="text-right font-mono">{{ r.day != null ? money(r.day) : '–' }}</td>
          <td class="text-right font-mono">{{ r.week != null ? money(r.week) : '–' }}</td>
          <td class="text-right font-mono" :class="r.weekPct == null ? 'text-gray-600' : r.weekPct >= 0 ? 'text-green-400' : 'text-red-400'">{{ r.weekPct != null ? `${r.weekPct >= 0 ? '+' : ''}${Math.round(r.weekPct)}%` : '–' }}</td>
          <td class="text-right font-mono text-gray-400">{{ r.end != null ? money(r.end) : '–' }}</td>
        </tr>
      </table>
      <div v-if="!result.rows.length" class="text-gray-500">poe.ninja has no history of this item in past leagues.</div>
      <div v-if="hint" class="text-gray-300 mt-0.5"><i class="fas fa-history mr-1 text-gray-500" />{{ hint }}</div>
      <div class="text-gray-600 mt-0.5">Prices in {{ unit.word }} of each league (a {{ unit.word }} is worth a different amount in each). Past leagues don't decide this one.</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { useMarket } from './use-market'
import { PAST_LEAGUES, MAX_PAST, pastLeaguesFrom, historyOf, compareLeagues, weekHint, type HistoryPoint } from './league-compare'

const props = defineProps<{ type: string, detailsId: string }>()
const { league, money, unit, poe2 } = useMarket()

const loading = ref('')
const error = ref('')
const result = shallowRef<ReturnType<typeof compareLeagues> | null>(null)
const hint = computed(() => result.value ? weekHint(result.value.rows) : null)

async function json (path: string): Promise<unknown> {
  const hit = CACHE.get(path)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.json
  const res = await Host.proxy(path)
  if (!res.ok) throw new Error(`poe.ninja: ${res.status}`)
  const v: unknown = await res.json()
  CACHE.set(path, { at: Date.now(), json: v })
  return v
}

// a newer load (other item or league) wins; an older one stops writing
let seq = 0
async function load () {
  const mine = ++seq
  const stale = () => mine !== seq
  const game = poe2.value ? 'poe2' : 'poe1'
  const cur = league.value
  result.value = null
  error.value = ''
  if (!cur || !props.detailsId || !props.type) { error.value = 'No league or poe.ninja item to compare.'; return }
  const unitId = game === 'poe2' ? 'exalted' : 'chaos'
  const details = (l: string) => `poe.ninja/${game}/api/economy/exchange/current/details?league=${encodeURIComponent(l)}&type=${encodeURIComponent(props.type)}&id=${encodeURIComponent(props.detailsId)}`
  try {
    loading.value = cur
    let points: HistoryPoint[] = []
    // a 404: poe.ninja keeps no daily history for this item
    try { points = historyOf(await json(details(cur)), unitId) } catch (e) { if (!String((e as Error).message).includes('404')) throw e }
    if (stale()) return
    if (!points.length) { error.value = 'poe.ninja has no daily history for this item (only exchange items, like currency and scarabs, have one).'; return }
    let index: unknown = null
    try { index = await json(`poe.ninja/${game}/api/data/index-state`) } catch {}
    const names = pastLeaguesFrom(index, cur, PAST_LEAGUES[game]).slice(0, MAX_PAST)
    const past: Array<{ league: string, points: HistoryPoint[] }> = []
    for (const l of names) {
      if (stale()) return
      loading.value = l
      try { past.push({ league: l, points: historyOf(await json(details(l)), unitId) }) } catch { past.push({ league: l, points: [] }) }
    }
    if (stale()) return
    result.value = compareLeagues({ league: cur, points }, past, Date.now())
  } catch (e) {
    if (!stale()) error.value = (e as Error).message || 'poe.ninja could not be reached.'
  } finally {
    if (!stale()) loading.value = ''
  }
}
watch(() => [props.type, props.detailsId, league.value], load, { immediate: true })
</script>

<script lang="ts">
// one download per league and item, kept 30 minutes (past leagues don't change)
const CACHE = new Map<string, { at: number, json: unknown }>()
const CACHE_MS = 30 * 60 * 1000
</script>
