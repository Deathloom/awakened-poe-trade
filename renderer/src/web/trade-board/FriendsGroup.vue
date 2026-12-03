<template>
  <!-- Deathloom fork (N12, N14): Friends → Group. League race card and what your
       friends still need, shared through build sharing (opt-in). -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
    <div class="max-w-3xl p-3 space-y-3">
      <div class="text-gray-400">
        Share a little with your build-sharing group: your league race card (character, level, campaign time, deaths,
        from the game's log) and your Shopping list. Off until you turn it on; it goes only to the people who can see
        your builds, with the next Push. Turning it off removes the file again.
      </div>
      <div v-if="!files.available" class="text-yellow-300">
        Set up Friends → Build sharing first (sign in, pick your player folder): sharing uses the same folder.</div>
      <div class="flex flex-wrap gap-x-6 gap-y-1">
        <label class="flex items-center gap-1"><input type="checkbox" :checked="share.race" :disabled="!files.available" @change="setGroupShare({ race: ($event.target as HTMLInputElement).checked })">Share my race card</label>
        <label class="flex items-center gap-1"><input type="checkbox" :checked="share.shopping" :disabled="!files.available" @change="setGroupShare({ shopping: ($event.target as HTMLInputElement).checked })">Share my Shopping list</label>
        <button class="ui-btn ui-btn-quiet ml-auto" title="Read the group's files again (Pull in Build sharing gets new ones)" @click="listGroupFiles"><i class="fas fa-redo mr-1" />Refresh</button>
      </div>
      <div v-if="files.error" class="text-red-400 text-xs">{{ files.error }}</div>

      <div class="rounded bg-gray-900 p-2">
        <div class="lg-head mb-1"><i class="fas fa-flag-checkered mr-1 text-gray-500" />League race<span class="text-gray-500 text-xs font-normal ml-2">{{ league || 'any league' }}</span></div>
        <div v-if="!race.length" class="text-gray-500 text-xs">Nobody shares a race card for this game and league yet.</div>
        <table v-else class="w-full text-xs">
          <tr class="text-gray-500"><th class="text-left font-normal">Player</th><th class="text-left font-normal">Character</th><th class="text-right font-normal">Level</th><th class="text-right font-normal" title="Campaign time (hours:minutes)">Campaign</th><th class="text-right font-normal">Deaths</th><th class="text-right font-normal">Updated</th></tr>
          <tr v-for="(r, i) of race" :key="r.player" class="border-t border-gray-800" :class="{ 'text-yellow-300': r.own }">
            <td>{{ i + 1 }}. {{ r.own ? 'You' : r.player }}</td>
            <td class="truncate max-w-0 w-full">{{ r.char }} <span class="text-gray-500">{{ r.cls }}</span></td>
            <td class="text-right">{{ r.level }}<i v-if="r.endgame" class="fas fa-map ml-1 text-gray-500" title="Reached maps" /></td>
            <td class="text-right font-mono">{{ hms(r.campaignMs) }}</td>
            <td class="text-right">{{ r.deaths }}</td>
            <td class="text-right text-gray-500">{{ agoText(r.at, now) }}</td>
          </tr>
        </table>
      </div>

      <div class="rounded bg-gray-900 p-2">
        <div class="lg-head mb-1"><i class="fas fa-shopping-cart mr-1 text-gray-500" />What friends still need</div>
        <div v-if="!wants.length" class="text-gray-500 text-xs">No friend shares a Shopping list for this game yet.</div>
        <div v-for="w of wants" :key="w.name" class="flex items-baseline gap-2 text-xs py-0.5 border-t border-gray-800">
          <span class="flex-1 min-w-0 truncate" :class="w.youSell ? 'text-yellow-300' : ''">{{ w.name }}</span>
          <span v-if="w.youSell" class="text-yellow-300" title="On your Sell list: tell them, or post it on the board">on your Sell list</span>
          <span class="text-gray-400">{{ w.players.join(', ') }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import { loadSellList } from '../market-history/market-tools'
import { groupFiles, groupShare, listGroupFiles, setGroupShare } from './group-share-store'
import { readRace, readShopping, raceTable, groupWants, hms, type RaceRow } from './group-share'
import { agoText } from './friends-feed'

listGroupFiles()
const files = groupFiles
const share = groupShare
const now = ref(Date.now())
const clock = setInterval(() => { if (document.visibilityState === 'visible') now.value = Date.now() }, 60_000)
onUnmounted(() => clearInterval(clock))

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
const league = computed(() => AppConfig().leagueId ?? '')
const race = computed(() => raceTable(files.value.files.flatMap((f): RaceRow[] => {
  if (f.kind !== 'race') return []
  const r = readRace(f.data)
  return r ? [{ ...r, player: f.player, own: f.own }] : []
}), game.value, league.value))
const wants = computed(() => groupWants(files.value.files.flatMap(f => {
  if (f.kind !== 'shopping') return []
  const s = readShopping(f.data)
  return s ? [{ ...s, player: f.player, own: f.own }] : []
}), game.value, loadSellList().map(e => e.name)))
</script>
