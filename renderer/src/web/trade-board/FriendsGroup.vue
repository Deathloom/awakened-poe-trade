<template>
  <!-- Deathloom fork (N12, N14): Friends → Group. League race card and what your
       friends still need, shared through build sharing (opt-in). -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
    <div class="max-w-3xl p-3 space-y-3">
      <div class="text-gray-400">
        Share a little with your build-sharing group: a status (Ready, Need a trade, AFK), your week's farming totals, your best drops, your league race card (character, level, campaign time, deaths,
        from the game's log) and your Shopping list. Off until you turn it on; it goes only to the people who can see
        your builds, with the next Push. Turning it off removes the file again.
      </div>
      <div v-if="!files.available" class="text-yellow-300">
        Set up Friends → Build sharing first (sign in with Discord or GitHub, pick your player folder): sharing uses the same folder.
        <button class="ui-btn ml-1" @click="setSub('friends', 'sharing')"><i class="fas fa-cloud" />Open Build sharing</button></div>
      <div class="flex flex-wrap gap-x-6 gap-y-1">
        <label class="flex items-center gap-1"><input type="checkbox" :checked="share.race" :disabled="!files.available" @change="setGroupShare({ race: ($event.target as HTMLInputElement).checked })">Share my league race card</label>
        <label class="flex items-center gap-1"><input type="checkbox" :checked="share.shopping" :disabled="!files.available" @change="setGroupShare({ shopping: ($event.target as HTMLInputElement).checked })">Share my Shopping list</label>
        <label class="flex items-center gap-1" title="Totals of your last 7 days of farming: maps, hours, profit, best strategy"><input type="checkbox" :checked="share.week" :disabled="!files.available" @change="setGroupShare({ week: ($event.target as HTMLInputElement).checked })">Share my week</label>
        <label class="flex items-center gap-1" title="Your top 5 drops of the league by value, from Mapping → This session's drop counter"><input type="checkbox" :checked="share.drops" :disabled="!files.available" @change="setGroupShare({ drops: ($event.target as HTMLInputElement).checked })">Share my best drops</label>
        <button class="ui-btn ui-btn-quiet ml-auto" title="Read the group's files again (Pull in Build sharing gets new ones)" @click="listGroupFiles"><i class="fas fa-redo mr-1" />Refresh</button>
      </div>
      <div v-if="files.error" class="text-red-400 text-xs">{{ files.error }}</div>

      <!-- backlog #39: Ready / Need a trade / AFK, set by hand -->
      <div class="rounded bg-gray-900 p-2">
        <div class="lg-head mb-1"><i class="fas fa-signal mr-1 text-gray-500" />Status</div>
        <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
          <span class="text-gray-400 text-xs mr-1">Yours:</span>
          <button v-for="o of STATUSES" :key="o.id" class="status-chip" :class="[`status-${o.id}`, { 'status-on': own?.status === o.id }]"
            :disabled="!files.available" :title="o.hint" :aria-pressed="own?.status === o.id" @click="pick(o.id)">
            <i class="fas mr-1" :class="o.icon" />{{ o.label }}</button>
          <input v-model="note" class="flex-1 min-w-[8rem] px-1.5 py-0.5 rounded bg-gray-800 border border-gray-700 text-xs" maxlength="60"
            :disabled="!files.available" placeholder="Note, e.g. selling 3 Divine Orbs" @keydown.enter="own && pick(own.status)">
          <button v-if="own" class="ui-btn ui-btn-quiet text-xs" title="Stop sharing a status" @click="setOwnStatus(null)">Clear</button>
        </div>
        <div v-if="!statuses.length" class="text-gray-500 text-xs">Nobody has set a status for this game yet. Set yours above: friends see it after your next Push.</div>
        <div v-for="r of statuses" :key="r.player" class="flex items-baseline gap-2 text-xs py-0.5 border-t border-gray-800" :class="{ 'opacity-50': r.stale }">
          <span class="w-28 truncate" :class="{ 'text-yellow-300': r.own }">{{ r.own ? 'You' : r.player }}</span>
          <span class="status-chip status-on" :class="`status-${r.status}`"><i class="fas mr-1" :class="iconOf(r.status)" />{{ labelOf(r.status) }}</span>
          <span class="flex-1 min-w-0 truncate text-gray-300">{{ r.note }}</span>
          <span class="text-gray-500" :title="r.stale ? 'Set over 3 hours ago: may be old' : ''">{{ agoText(r.at, now) }}</span>
        </div>
      </div>

      <!-- backlog #40: weekly group recap -->
      <div class="rounded bg-gray-900 p-2">
        <div class="flex items-baseline mb-1">
          <span class="lg-head"><i class="fas fa-calendar-week mr-1 text-gray-500" />This week</span>
          <span v-if="week" class="ml-2 text-gray-400 text-xs">{{ week.rows.length }} player{{ week.rows.length === 1 ? '' : 's' }}, {{ week.maps }} {{ mapWord }}, {{ week.hours.toFixed(1) }} h, <span class="text-yellow-300">{{ money(week.profit) }}</span></span>
          <button v-if="week" class="ui-btn ui-btn-quiet ml-auto text-xs" title="Copy the group week as text for Discord" @click="copyWeek"><i class="fas fa-copy mr-1" />{{ weekCopied ? 'Copied' : 'Copy for Discord' }}</button>
        </div>
        <div v-if="!week" class="text-gray-500 text-xs">Nobody shares their week for this game yet. Tick Share my week above: the last 7 days of Mapping → Farming, totals only.</div>
        <template v-else>
          <table class="w-full text-xs">
            <tr class="text-gray-500"><th class="text-left font-normal">Player</th><th class="text-right font-normal">{{ game === 'poe2' ? 'Waystones' : 'Maps' }}</th><th class="text-right font-normal">Hours</th><th class="text-right font-normal">Profit</th><th class="text-right font-normal">Per hour</th><th class="text-left font-normal pl-3">Mostly</th></tr>
            <tr v-for="r of week.rows" :key="r.player" class="border-t border-gray-800" :class="{ 'text-yellow-300': r.own }">
              <td>{{ r.own ? 'You' : r.player }}</td>
              <td class="text-right">{{ r.maps }}</td>
              <td class="text-right">{{ r.hours.toFixed(1) }}</td>
              <td class="text-right" :class="r.profit < 0 ? 'text-red-400' : ''">{{ money(r.profit) }}</td>
              <td class="text-right">{{ money(r.perHour) }}</td>
              <td class="pl-3 truncate max-w-0 w-1/4 text-gray-400">{{ r.best }}</td>
            </tr>
          </table>
          <div v-if="week.mostMaps || week.bestPerHour" class="flex flex-wrap gap-x-4 text-xs text-gray-400 mt-1">
            <span v-if="week.mostMaps"><i class="fas fa-running mr-1 text-gray-500" />Most {{ mapWord }}: {{ week.mostMaps.own ? 'you' : week.mostMaps.player }}</span>
            <span v-if="week.bestPerHour"><i class="fas fa-tachometer-alt mr-1 text-gray-500" />Best per hour: {{ week.bestPerHour.own ? 'you' : week.bestPerHour.player }}</span>
          </div>
        </template>
      </div>

      <!-- 22 Dec idea 31: best drops wall -->
      <div class="rounded bg-gray-900 p-2">
        <div class="flex items-baseline mb-1">
          <span class="lg-head"><i class="fas fa-gem mr-1 text-gray-500" />Best drops</span>
          <span class="text-gray-500 text-xs ml-2">{{ league || 'any league' }}</span>
        </div>
        <div v-if="!wall.length" class="text-gray-500 text-xs">No drops yet. Count drops in Mapping → This session (drop counter); the ones with a poe.ninja price land here. Tick Share my best drops to show your top 5 to the group.</div>
        <table v-else class="w-full text-xs">
          <tr v-for="(r, i) of wall" :key="i" class="border-t border-gray-800 first:border-t-0" :class="{ 'text-yellow-300': r.own }">
            <td class="w-5 text-gray-500 tabular-nums">{{ i + 1 }}</td>
            <td class="truncate max-w-0 w-1/2">{{ r.name }}<span v-if="r.count > 1" class="text-gray-500"> ×{{ r.count }}</span></td>
            <td class="text-gray-400">{{ r.own ? 'You' : r.player }}</td>
            <td class="text-right tabular-nums">{{ money(r.value) }}</td>
          </tr>
        </table>
        <div v-if="wall.some(r => r.own) && !share.drops" class="text-gray-500 text-xs mt-1">Only you see your own drops until you tick Share my best drops.</div>
      </div>

      <div class="rounded bg-gray-900 p-2">
        <div class="lg-head mb-1"><i class="fas fa-flag-checkered mr-1 text-gray-500" />League race<span class="text-gray-500 text-xs font-normal ml-2">{{ league || 'any league' }}</span></div>
        <div v-if="!race.length" class="text-gray-500 text-xs">Nobody shares a league race card for this game and league yet.</div>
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
          <span v-else-if="w.youWant" class="text-orange-300" title="On your Shopping list too: agree who buys it first so you don't both pay for one">you need it too</span>
          <span class="text-gray-400">{{ w.players.join(', ') }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useNow } from '@/web/ui/use-now'
import { computed, onUnmounted, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { loadSellList } from '../market-history/market-tools'
import { groupFiles, groupShare, listGroupFiles, setGroupShare, ownStatus, setOwnStatus } from './group-share-store'
import { readRace, readShopping, raceTable, groupWants, hms, readStatus, statusList, GROUP_STATUSES, readWeek, groupWeek, groupWeekText, readDrops, dropsWall, type RaceRow, type GroupStatus, type SharedDrops } from './group-share'
import { BEST_SHARE, BEST_DROPS_KEY, loadBestDrops } from '../companion/best-drops'
import { gameKey } from '../game-storage'
import { Host } from '@/web/background/IPC'
import { usePoeninja } from '@/web/background/Prices'
import { agoText } from './friends-feed'
import { setSub } from '../desktop/view-route'

listGroupFiles()
const files = groupFiles
const share = groupShare
const now = useNow(60_000)

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
const league = computed(() => AppConfig().leagueId ?? '')
const race = computed(() => raceTable(files.value.files.flatMap((f): RaceRow[] => {
  if (f.kind !== 'race') return []
  const r = readRace(f.data)
  return r ? [{ ...r, player: f.player, own: f.own }] : []
}), game.value, league.value))
// backlog #39: status chips
const STATUSES = GROUP_STATUSES
const own = ownStatus
const note = ref(ownStatus.value?.note ?? '')
// a game switch reloads ownStatus (storage event from setStorageGame): follow it
watch(() => ownStatus.value, (v) => { note.value = v?.note ?? '' })
function pick (s: GroupStatus) { setOwnStatus(s, note.value) }
const iconOf = (s: GroupStatus) => GROUP_STATUSES.find(o => o.id === s)?.icon ?? ''
const labelOf = (s: GroupStatus) => GROUP_STATUSES.find(o => o.id === s)?.label ?? s
const statuses = computed(() => statusList(files.value.files.flatMap(f => {
  if (f.kind !== 'status') return []
  const st = readStatus(f.data)
  return st ? [{ ...st, player: f.player, own: f.own }] : []
}), game.value, now.value))
// backlog #40: weekly group recap
const mapWord = computed(() => game.value === 'poe2' ? 'waystones' : 'maps')
const week = computed(() => groupWeek(files.value.files.flatMap(f => {
  if (f.kind !== 'week') return []
  const w = readWeek(f.data)
  return w ? [{ ...w, player: f.player, own: f.own }] : []
}), game.value, league.value, now.value))
// 22 Dec idea 31: best drops wall (your own list shows even before you share it)
const ownDrops = ref(loadBestDrops())
const onDropsStorage = (e: StorageEvent) => { if (e.key === gameKey(BEST_DROPS_KEY)) ownDrops.value = loadBestDrops() }
window.addEventListener('storage', onDropsStorage)
onUnmounted(() => { window.removeEventListener('storage', onDropsStorage) })
const wall = computed(() => {
  const shared = files.value.files.flatMap(f => {
    if (f.kind !== 'drops' || f.own) return []
    const d = readDrops(f.data)
    return d ? [{ ...d, player: f.player, own: false }] : []
  })
  const mine: Array<SharedDrops & { player: string, own: boolean }> = ownDrops.value.drops.length && ownDrops.value.league === league.value
    ? [{ game: game.value, league: ownDrops.value.league, top: ownDrops.value.drops.slice(0, BEST_SHARE), at: 0, player: files.value.own, own: true }]
    : []
  return dropsWall([...shared, ...mine], game.value, league.value)
})
const { xchgRate } = usePoeninja()
function money (n: number) {
  const unit = game.value === 'poe2' ? ' ex' : ' c'
  const d = xchgRate.value
  if (d && Math.abs(n) >= d) return `${(n / d).toFixed(1)} div`
  return `${Math.round(n)}${unit}`
}
const weekCopied = ref(false)
function copyWeek () {
  if (!week.value) return
  Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text: groupWeekText(week.value, game.value, money) } })
  weekCopied.value = true
  setTimeout(() => { weekCopied.value = false }, 1500)
}
const wants = computed(() => groupWants(files.value.files.flatMap(f => {
  if (f.kind !== 'shopping') return []
  const s = readShopping(f.data)
  return s ? [{ ...s, player: f.player, own: f.own }] : []
}), game.value, loadSellList().map(e => e.name)))
</script>

<style>
.status-chip { display: inline-flex; align-items: center; padding: 0.05rem 0.5rem; border-radius: 999px; border: 1px solid rgb(var(--g-700)); color: rgb(var(--g-400)); font-size: 0.75rem; white-space: nowrap; }
.status-chip:disabled { opacity: 0.5; }
button.status-chip:not(:disabled):hover { border-color: rgb(var(--g-500)); color: rgb(var(--g-200)); }
.status-ready.status-on { color: rgb(var(--gn-300)); border-color: rgb(var(--gn-600)); background: rgb(var(--gn-900) / 0.6); }
.status-trade.status-on { color: rgb(var(--accent)); border-color: rgb(var(--accent) / 0.7); background: rgb(var(--accent) / 0.12); }
.status-afk.status-on { color: rgb(var(--g-300)); border-color: rgb(var(--g-600)); background: rgb(var(--g-700) / 0.5); }
</style>
