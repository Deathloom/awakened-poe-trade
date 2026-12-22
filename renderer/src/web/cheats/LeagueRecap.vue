<template>
  <!-- Deathloom fork (Q29, 27 Nov 2026): league recap card. One summary of what
       Orbhoarder kept on this PC for a league; Copy gives plain text for friends.
       Nothing is read from GGG's site, API or the game. -->
  <div class="space-y-2">
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-gray-400">League</span>
      <select v-model="picked" class="ui-input px-1 rounded bg-gray-900 border border-gray-700">
        <option v-for="l of leagueList" :key="l" :value="l">{{ l }}</option>
      </select>
      <button class="ui-btn ml-auto" :disabled="recap.empty" title="Copy the recap as text (for Discord or a chat with friends)" @click="copy(recapText(recap, unit), 'recap')">
        <i class="far mr-1" :class="copiedKey === 'recap' ? 'fa-check' : 'fa-copy'" />Copy</button>
    </div>
    <div v-if="!leagueList.length" class="text-gray-500">No league picked and nothing kept yet.</div>
    <div v-else-if="recap.empty" class="text-gray-500">Nothing kept for {{ recap.league }} on this PC yet. Maps with loot typed in (This session), trades<template v-if="!poe2">, the league checklist and challenge ticks</template> all count.</div>
    <template v-else>
      <div v-if="recap.from" class="text-gray-400">{{ fmtDate(recap.from) }} to {{ fmtDate(recap.to) }} · {{ recap.days }} day{{ recap.days === 1 ? '' : 's' }}</div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div v-for="t of tiles" :key="t.label" class="rounded bg-gray-900 px-2 py-1">
          <div class="text-xs text-gray-500">{{ t.label }}</div>
          <div class="text-gray-100 text-base">{{ t.value }}</div>
          <div v-if="t.sub" class="text-xs text-gray-500">{{ t.sub }}</div>
        </div>
      </div>
      <div v-if="recap.characters.length">
        <div class="text-gray-100 font-semibold mb-0.5">Characters</div>
        <div v-for="c of recap.characters" :key="c.name" class="flex items-baseline gap-x-2 text-gray-300">
          <span>{{ c.name }}</span><span class="text-gray-500">{{ c.cls }}</span>
          <span class="ml-auto">level {{ c.level }}</span>
          <span class="w-20 text-right text-gray-500">{{ c.deaths }} death{{ c.deaths === 1 ? '' : 's' }}</span>
          <span class="w-20 text-right text-gray-500" title="Campaign time (acts 1–10)">{{ c.campaignMs ? fmtHours(c.campaignMs) : '' }}</span>
        </div>
      </div>
      <div v-if="recap.maps">
        <div class="text-gray-100 font-semibold mb-0.5">Mapping</div>
        <div class="text-gray-300">{{ recap.maps }} maps in {{ recap.mapHours.toFixed(1) }} h · {{ fmt(recap.profit) }}{{ unit }} profit · {{ fmt(recap.perHour) }}{{ unit }} an hour</div>
        <div v-if="recap.bestStrategy" class="text-gray-300">Best strategy: <span class="text-green-400">{{ recap.bestStrategy.name }}</span>
          <span class="text-gray-500"> · {{ fmt(recap.bestStrategy.perHour) }}{{ unit }}/h over {{ recap.bestStrategy.maps }} maps</span></div>
        <div v-if="recap.topMechanic" class="text-gray-400">Most seen mechanic: {{ recap.topMechanic.name }} ({{ recap.topMechanic.maps }} maps)</div>
      </div>
      <div v-if="recap.sales || recap.purchases">
        <div class="text-gray-100 font-semibold mb-0.5">Trades</div>
        <div class="text-gray-300">{{ recap.sales }} sold · {{ recap.purchases }} bought</div>
        <div v-if="recap.sold.length" class="text-gray-400">Sold for {{ recap.sold.slice(0, 4).map(s => `${fmtAmount(s.amount)} ${s.currency}`).join(', ') }}</div>
      </div>
      <!-- backlog items 16 and 20: deaths and visits per zone this league -->
      <div v-if="deadly.length">
        <div class="text-gray-100 font-semibold mb-0.5">Where you die</div>
        <div v-for="z of deadly" :key="z.name" class="flex items-baseline gap-x-2 text-gray-300">
          <span class="truncate">{{ z.name }}</span>
          <span class="ml-auto text-gray-400 whitespace-nowrap">{{ z.deaths }} death{{ z.deaths === 1 ? '' : 's' }}</span>
          <span class="w-24 text-right text-gray-500 whitespace-nowrap" title="Times you entered the zone. For a boss arena each visit is one try.">{{ z.visits }} visit{{ z.visits === 1 ? '' : 's' }}</span>
        </div>
      </div>
      <!-- 22 Dec ideas #13: maps entered this league -->
      <div v-if="mapsSeen.length">
        <div class="text-gray-100 font-semibold mb-0.5">Maps visited</div>
        <div class="text-gray-300">{{ mapsSeen.length }} different map{{ mapsSeen.length === 1 ? '' : 's' }} this league<button class="ml-2 text-blue-400 hover:underline" @click="showMaps = !showMaps">{{ showMaps ? 'hide' : 'show' }}</button></div>
        <div v-if="showMaps" class="text-gray-400">{{ [...mapsSeen].sort((a, b) => a.localeCompare(b)).join(', ') }}</div>
      </div>
      <div v-if="recap.pinnacles.length || recap.voidstones">
        <div class="text-gray-100 font-semibold mb-0.5">Endgame</div>
        <div v-if="recap.pinnacles.length" class="text-gray-300">Bosses: {{ recap.pinnacles.join(', ') }}</div>
        <div v-if="recap.voidstones" class="text-gray-300">Voidstones: {{ recap.voidstones }}/4</div>
      </div>
    </template>
    <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />Only what Orbhoarder kept on this PC: map runs with loot typed in, trades seen in the game log<template v-if="!poe2">, characters followed from level 2, and your own ticks</template>. Names are in the copied text; nothing else about you is.</div>
  </div>
</template>

<script setup lang="ts">
import { shortNumber } from '@/web/format/numbers'
import { computed, ref, shallowRef, watch } from 'vue'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig, type Config } from '@/web/Config'
import { useCopyFeedback } from '../pob/market'
import { loadFarmRuns } from '../market-history/market-tools'
import { loadLedger } from '../companion/ledger'
import { loadPaceStore } from '../companion/pace-log'
import { PROGRESS, loadProgress } from './progress'
import { CHALLENGES, CHALLENGE_TOTAL, challengeLeague, doneCount, loadChallengeTicks } from './challenges'
import { leagueRecap, recapText, fmtHours } from './league-recap'
import { loadZoneDeaths, deadliestZones, mapsVisited } from '../companion/zone-deaths'

const leagues = useLeagues()
const current = computed(() => challengeLeague(leagues.selectedId.value, (AppConfig() as Config | null)?.leagueId))
// Deathloom fork (PoE2 parity P2): PoE2 gets the generic part only (maps, profit in
// exalted, trades); characters, the checklist and challenges are PoE1 tracking
// Deathloom fork: follows a game switch (the card used to keep the game it opened in)
const poe2 = computed(() => (AppConfig() as Config | null)?.game === 'poe2')
const unit = computed(() => poe2.value ? 'ex' : 'c')

// read when the card opens and again on a game switch (the card is a look back, not
// live; farming runs and the ledger are kept per game)
const farmRuns = shallowRef(loadFarmRuns())
const ledger = shallowRef(loadLedger())
watch(poe2, () => { farmRuns.value = loadFarmRuns(); ledger.value = loadLedger() })
const paceRuns = computed(() => poe2.value ? [] : loadPaceStore().runs)

// the current league first, then other leagues seen in farming runs or trades
const leagueList = computed(() => {
  const seen = new Set<string>()
  if (current.value) seen.add(current.value)
  for (const r of farmRuns.value) if (r.league) seen.add(r.league)
  for (const t of ledger.value) if (t.league) seen.add(t.league)
  return [...seen].slice(0, 20)
})
const picked = ref(current.value || leagueList.value[0] || '')
watch(current, (l) => { if (l && !picked.value) picked.value = l })
// a league of the other game isn't in this game's list: pick this game's current one
watch(leagueList, (list) => { if (!list.includes(picked.value)) picked.value = current.value || list[0] || '' })

const recap = computed(() => {
  const league = picked.value
  return leagueRecap({
    league,
    farmRuns: farmRuns.value,
    ledger: ledger.value,
    paceRuns: paceRuns.value,
    progress: poe2.value ? [] : PROGRESS,
    progressTicks: poe2.value ? new Set<string>() : loadProgress(league),
    challengesDone: poe2.value ? 0 : doneCount(loadChallengeTicks(league), CHALLENGES),
    challengesTotal: league && !poe2.value ? CHALLENGE_TOTAL : 0
  })
})

// where you die (zone-deaths.ts): read when the league changes
const deadly = computed(() => deadliestZones(loadZoneDeaths(), picked.value))
const mapsSeen = computed(() => mapsVisited(loadZoneDeaths(), picked.value))
const showMaps = ref(false)

// idea 27: the app's one number format
const fmt = (n: number) => shortNumber(n)
const fmtAmount = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(1)
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })

const tiles = computed(() => {
  const r = recap.value
  const top = r.characters[0]
  const maps = { label: 'Maps', value: String(r.maps), sub: r.maps ? `${fmt(r.perHour)}${unit.value} an hour` : undefined }
  if (poe2.value) {
    return [
      maps,
      { label: 'Hours mapping', value: r.mapHours.toFixed(1), sub: undefined },
      { label: 'Profit', value: `${fmt(r.profit)}${unit.value}`, sub: undefined },
      { label: 'Trades', value: String(r.sales + r.purchases), sub: `${r.sales} sold` }
    ]
  }
  return [
    { label: 'Highest level', value: top ? String(top.level) : '–', sub: top?.name },
    maps,
    { label: 'Deaths', value: String(r.deaths), sub: r.characters.length ? `${r.characters.length} character${r.characters.length === 1 ? '' : 's'}` : undefined },
    { label: 'Challenges', value: `${r.challengesDone}/${r.challengesTotal}`, sub: r.pinnacles.length ? `${r.pinnacles.length} boss${r.pinnacles.length === 1 ? '' : 'es'} beaten` : undefined }
  ]
})

const { copiedKey, copy } = useCopyFeedback()
</script>
