<template>
  <!-- Deathloom fork: this play session from Client.txt (Orbhoarder window) -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800 text-xs">
    <div class="flex items-baseline px-2 py-1 border-b border-gray-700">
      <span class="lg-head"><i class="fas fa-stopwatch mr-1 text-gray-500" />This session</span>
      <span class="ml-2 text-gray-500">since {{ clock(s.start) }} · {{ dur(Math.max(0, s.lastAt - s.start)) }}<span v-if="afkMs >= 60_000" title="Time with AFK mode on (the game's /afk or idle in hideout): left out of map and area times"> · AFK {{ dur(afkMs) }}</span></span>
      <!-- Deathloom fork (N20): AFK mode on (Client.txt): map timer, area times and the stopwatch stand still -->
      <span v-if="s.afkSince != null" class="ml-2 text-yellow-300" title="The game says AFK mode is on. The map timer, area times and a running stopwatch wait until you are back.">
        <i class="fas fa-pause-circle mr-0.5" />AFK</span>
      <!-- stopwatch you start yourself (replaces the old Stopwatch widget) -->
      <span class="ml-auto flex items-center gap-x-1 text-gray-300" title="Stopwatch: start and pause it yourself">
        <i class="fas fa-hourglass-half text-gray-500" />{{ dur(watchMs) }}
        <button class="ui-btn ui-btn-quiet px-0.5" :title="watch.startedAt ? 'Pause the stopwatch' : 'Start the stopwatch'" :aria-label="watch.startedAt ? 'Pause the stopwatch' : 'Start the stopwatch'" @click="toggleWatch">
          <i class="fas" :class="watch.startedAt ? 'fa-pause' : 'fa-play'" /></button>
      </span>
      <span v-if="copied" class="ml-2 text-green-400" role="status">Copied for Discord</span>
      <UiMenu class="ml-1" :items="menuItems" title="More: copy for Discord, reset the stopwatch, start a new session" align-right />
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2 py-1 space-y-1">
      <div class="flex flex-wrap gap-x-4 text-gray-300">
        <span>Maps: {{ maps.length }}<span v-if="avgMap" class="text-gray-500"> · avg {{ dur(avgMap) }}</span></span>
        <span v-if="perHour" title="Maps finished per hour of map time">{{ perHour }}/h</span>
        <span :class="s.deaths ? 'text-red-300' : ''">Deaths: {{ s.deaths }}</span>
        <span title="Trades this session. What you sold and bought, with prices: Trade → Whispers and ledger → Ledger.">Trades: {{ s.trades }}</span>
        <span v-if="pace" :title="pace.title">Levelling: {{ pace.text }}</span>
        <span v-if="profit.perHour != null" class="text-yellow-300" :title="`Loot ${money(profit.loot)} − map costs ${money(profit.cost)}, per hour of map time`">
          Profit: {{ money(profit.perHour) }}/h</span>
      </div>

      <!-- 22 Dec ideas #11 / #16: map level trend and what deaths cost -->
      <div v-if="trend" class="text-gray-400" :title="'Average area level of finished maps; area level follows the map or waystone tier'">
        <span :class="trend.change != null && trend.change <= -0.5 ? 'text-yellow-300' : ''">{{ trend.text }}</span>
      </div>
      <div v-if="deathRate" class="text-gray-400" :title="`From the loot you added: ${deathRate.maps.withDeath} maps with a death, ${deathRate.maps.without} without`">
        Maps with a death: <span class="text-red-300">{{ money(deathRate.withDeath) }}/h</span> · without: <span class="text-yellow-300">{{ money(deathRate.without) }}/h</span>
      </div>
      <!-- 100 ideas #22: this session against your last few -->
      <div v-if="compare" class="text-gray-400" :title="`Per hour of play, against the average of your last ${compare.n} session${compare.n === 1 ? '' : 's'}`">
        Against your last {{ compare.n === 1 ? 'session' : `${compare.n} sessions` }}:
        <span :class="compare.now.maps >= compare.avg.maps ? 'text-green-400' : 'text-yellow-300'">{{ compare.now.maps.toFixed(1) }}</span> {{ mapWordPlural }}/h <span class="text-gray-500">({{ compare.avg.maps.toFixed(1) }})</span> ·
        <span :class="compare.now.profit >= compare.avg.profit ? 'text-green-400' : 'text-yellow-300'">{{ money(compare.now.profit) }}</span>/h <span class="text-gray-500">({{ money(compare.avg.profit) }})</span> ·
        <span :class="compare.now.deaths <= compare.avg.deaths ? 'text-green-400' : 'text-yellow-300'">{{ compare.now.deaths.toFixed(1) }}</span> deaths/h <span class="text-gray-500">({{ compare.avg.deaths.toFixed(1) }})</span>
      </div>
      <!-- 100 ideas #28: maps in a row without dying -->
      <div v-if="streak.best >= 2" class="text-gray-400" :title="`Finished ${mapWordPlural} in a row without a death; best this session ${streak.best}`">
        Death-free streak: <span :class="streak.now >= streak.best && streak.now > 0 ? 'text-green-400' : 'text-gray-200'">{{ streak.now }}</span> {{ streak.now === 1 ? mapWordOne : mapWordPlural }}<span v-if="streak.best > streak.now" class="text-gray-500"> (best {{ streak.best }})</span>
      </div>
      <!-- 100 ideas #23: profit per map across the session -->
      <div v-if="perMap" class="flex items-center gap-2 text-gray-400" :title="`Loot minus cost of each ${mapWordOne} you added loot to, oldest on the left; last ${money(perMap[perMap.length - 1])}`">
        <span>Profit per {{ mapWordOne }}</span>
        <svg class="h-4 w-28" viewBox="0 0 112 16" preserveAspectRatio="none" role="img" :aria-label="`Profit per ${mapWordOne} over ${perMap.length} ${mapWordPlural}`">
          <polyline :points="sparkPoints(perMap, 112, 16)" fill="none" stroke="currentColor" stroke-width="1.5" class="text-yellow-300" />
        </svg>
        <span class="font-mono" :class="perMap[perMap.length - 1] < 0 ? 'text-red-300' : 'text-yellow-300'">{{ money(perMap[perMap.length - 1]) }}</span>
      </div>

      <!-- Deathloom fork (idea 15): a goal for this session, with progress -->
      <div v-if="goalProg" class="flex items-center gap-2" :title="goal?.kind === 'divines' ? 'Profit is the loot you add minus map costs' : 'Finished maps this session'">
        <span class="lg-sub">Goal:</span>
        <div class="flex-1 max-w-40 h-1.5 rounded bg-gray-900 overflow-hidden" role="progressbar" :aria-valuenow="goalProg.pct" aria-valuemin="0" aria-valuemax="100">
          <div class="h-full" :class="goalProg.reached ? 'bg-green-500' : 'bg-yellow-500'" :style="{ width: goalProg.pct + '%' }" />
        </div>
        <span :class="goalProg.reached ? 'text-green-400' : 'text-gray-300'">{{ goalProg.text }}</span>
      </div>
      <div v-else-if="goal?.kind === 'divines'" class="text-gray-500">Goal: {{ goal.target }} divines profit (waiting for the divine price)</div>
      <div v-if="goalEdit" class="flex flex-wrap items-center gap-1">
        <span class="lg-sub mr-1">Session goal:</span>
        <input v-model.number="goalTarget" type="number" min="1" step="1" class="w-14 bg-gray-900 rounded px-1" aria-label="Goal amount"
          @keydown.enter="saveGoal">
        <select v-model="goalKind" class="bg-gray-900 rounded px-1" aria-label="Goal kind">
          <option value="maps">maps</option>
          <option value="divines">divines profit</option>
        </select>
        <button class="ui-btn ui-btn-primary" :disabled="!(goalTarget > 0)" @click="saveGoal">Save goal</button>
        <button v-if="goal" class="ui-btn" @click="clearGoal">Remove goal</button>
        <button class="ui-btn ui-btn-quiet" @click="goalEdit = false">Cancel</button>
      </div>
      <!-- 22 Dec ideas #15: optional break reminder (this PC, both games) -->
      <div v-if="breakEdit" class="flex flex-wrap items-center gap-1">
        <span class="lg-sub mr-1">Break reminder:</span>
        <select v-model.number="breakHours" class="bg-gray-900 rounded px-1" aria-label="Remind me after">
          <option :value="0">off</option>
          <option v-for="h of [1, 2, 3, 4]" :key="h" :value="h">every {{ h }} h of play</option>
        </select>
        <button class="ui-btn ui-btn-primary" @click="saveBreak">Save</button>
        <button class="ui-btn ui-btn-quiet" @click="breakEdit = false">Cancel</button>
        <div class="w-full text-gray-500 text-xs">A Windows notification and a line in Recent alerts once you've played that long in one session (AFK time left out).</div>
      </div>

      <!-- Map profit: loot value per map, typed in (nothing is read from the game but the log) -->
      <div v-if="lootTarget" class="flex flex-wrap items-center gap-1">
        <span class="lg-sub mr-1" :title="'Add what this map dropped (your estimate). ' + (current ? 'Current map.' : 'Last map.')">
          Loot{{ current ? '' : ' (last map)' }}:</span>
        <span class="text-yellow-300 mr-1">{{ money(lootTarget.loot ?? 0) }}</span>
        <button v-for="b of LOOT_STEPS" :key="b" class="ui-btn" @click="addLoot(b)">+{{ b }}{{ unit }}</button>
        <button v-if="divine" class="ui-btn" :title="`1 divine = ${Math.round(divine)} ${unit}`" @click="addLoot(divine)">+1 div</button>
        <input v-model.number="lootInput" type="number" min="0" class="w-14 bg-gray-900 rounded px-1" :placeholder="unit" :title="`Type an amount in ${unitName} and press Enter`"
          @keydown.enter="lootInput && addLoot(lootInput); lootInput = null">
        <button v-if="lootTarget.loot" class="ui-btn" title="Clear this map's loot" aria-label="Clear this map's loot" @click="setLoot(0)"><i class="fas fa-undo" /></button>
        <span class="ml-auto text-gray-500" :title="poe2 ? 'What running one map costs you (waystone, tablets, splinters…), taken off the profit' : 'What running one map costs you (map, threads, astrolabes…), taken off the profit'">
          Cost/map <input :value="cost || ''" type="number" min="0" class="w-12 bg-gray-900 rounded px-1" placeholder="0" @change="setCost(($event.target as HTMLInputElement).valueAsNumber)"> {{ unit }}</span>
      </div>

      <!-- Deathloom fork (W11): drop counter; a counted drop adds its poe.ninja price to the map's loot -->
      <div v-if="lootTarget || drops.length" class="flex flex-wrap items-center gap-1">
        <span class="lg-sub mr-1" title="Count what dropped: pick an item (poe.ninja price is added to this map's loot). Click a chip for one more, right-click for one less.">Drops:</span>
        <button v-for="[name, n] of drops" :key="name" class="px-1 rounded bg-gray-900 text-gray-300 hover:bg-gray-700"
          :title="`${dropPrice(name) == null ? 'No poe.ninja price' : money(dropPrice(name)! * n)} · click +1, right-click −1`"
          @click="countOne(name, 1)" @contextmenu.prevent="countOne(name, -1)">{{ name }} ×{{ n }}</button>
        <input v-if="lootTarget" v-model="dropInput" list="session-drop-items" class="w-36 bg-gray-900 rounded px-1" placeholder="+ drop…" spellcheck="false"
          @change="countOne(dropInput, 1); dropInput = ''">
        <datalist id="session-drop-items"><option v-for="n of dropNames" :key="n" :value="n" /></datalist>
        <span v-if="dropsWorth > 0" class="ml-auto text-gray-500" title="Counted drops at today's poe.ninja prices">≈ {{ money(dropsWorth) }}</span>
      </div>

      <div v-if="current" class="text-gray-200">
        <span class="lg-sub">Now:</span> {{ current.name || current.code }}
        <span class="text-gray-500">(area level {{ current.level }})</span>
        <span class="ml-1 font-mono">{{ dur(currentMs ?? 0) }}</span>
        <span v-for="m of current.mechanics" :key="m" class="ml-1 px-1 rounded bg-gray-700 text-gray-200">{{ m }}</span>
        <!-- 22 Dec ideas #12: your note for this map -->
        <button v-if="current.name && noteEdit !== current.name" class="ml-1 text-gray-500 hover:text-gray-200" :title="notes[current.name] ? 'Change your note for this map' : 'Add a note for this map (shown next time you run it)'"
          @click="editNote(current.name)"><i class="fas fa-sticky-note" /></button>
        <div v-if="current.name && notes[current.name] && noteEdit !== current.name" class="text-yellow-200 text-sm">Your note: {{ notes[current.name].text }}</div>
      </div>
      <div v-if="noteEdit" class="flex flex-wrap items-center gap-1">
        <span class="lg-sub mr-1">Note for {{ noteEdit }}:</span>
        <input v-model="noteText" maxlength="120" class="flex-1 min-w-32 bg-gray-900 rounded px-1" aria-label="Map note" placeholder="Great layout, skip the boss…" @keydown.enter="saveNote">
        <button class="ui-btn ui-btn-primary" @click="saveNote">Save</button>
        <button class="ui-btn ui-btn-quiet" @click="noteEdit = ''">Cancel</button>
      </div>

      <div v-if="mechanics.length" class="flex flex-wrap gap-1 items-baseline">
        <span class="lg-sub mr-1" title="Counted once per area, from the league NPC's voice lines">Mechanics:</span>
        <span v-for="[m, n] of mechanics" :key="m" class="px-1 rounded bg-gray-900 text-gray-300">{{ m }} ×{{ n }}</span>
      </div>

      <div v-if="recent.length">
        <div class="lg-sub">Last maps</div>
        <div v-for="r of recent" :key="r.seed + r.code" class="flex gap-x-2 text-gray-400">
          <span class="truncate flex-1 min-w-0">{{ r.name || r.code }} <span class="text-gray-600">{{ r.level }}</span>
            <button v-if="r.name" class="ml-1 hover:text-gray-200" :class="notes[r.name] ? 'text-yellow-300' : 'text-gray-600'" :title="notes[r.name] ? `Your note: ${notes[r.name].text}` : 'Add a note for this map'" @click="editNote(r.name)"><i class="fas fa-sticky-note" /></button></span>
          <span v-if="r.mechanics.length" class="truncate text-gray-500">{{ r.mechanics.join(', ') }}</span>
          <span v-if="r.deaths" class="text-red-300">{{ r.deaths }}✝</span>
          <span v-if="r.loot" class="text-yellow-300">{{ money(r.loot) }}</span>
          <span class="font-mono w-12 text-right">{{ dur(r.ms) }}</span>
        </div>
      </div>

      <!-- 100 ideas #18: maps, hideout and town, loading screens, the rest -->
      <div v-if="split" class="flex flex-wrap items-center gap-x-3 text-gray-400" title="This session's time: maps, hideout and town, loading screens (count × average) and everything else">
        <span class="lg-sub">Time split</span>
        <span v-for="p of splitParts" :key="p.label"><span class="inline-block w-2 h-2 rounded-sm mr-1" :class="p.dot" />{{ p.label }} <span class="font-mono text-gray-300">{{ dur(p.ms) }}</span> <span class="text-gray-500">{{ p.pct }}%</span></span>
      </div>
      <div v-if="zones.length">
        <div class="lg-sub" title="Time in each area this session (town and hideout too; breaks over 20 min not counted)">Where the time went</div>
        <div class="flex flex-wrap gap-x-3 text-gray-400">
          <span v-for="z of zones" :key="z.name">{{ z.name }} <span class="font-mono text-gray-300">{{ dur(z.ms) }}</span></span>
        </div>
      </div>

      <div class="flex flex-wrap gap-x-4 text-gray-500">
        <span v-if="s.loads.length" :title="`Last ${s.loads.length} loading screens · slowest ${Math.max(...s.loads).toFixed(1)} s`">
          Loading: avg {{ avgLoad.toFixed(1) }} s ({{ s.loadCount }} screens)</span>
        <span v-if="s.disconnects.length" class="text-yellow-300" :title="s.disconnects.map(d => `${clock(d.at)} ${d.reason}`).join('\n')">
          Disconnects: {{ s.disconnects.length }} · last {{ clock(s.disconnects[s.disconnects.length - 1].at) }}</span>
      </div>

      <!-- Deathloom fork (Q19): your strategy earns less than it used to -->
      <farm-nudge :runs="farmRuns" :strategy="strategy" />

      <div v-for="h of hints" :key="h.text" :class="h.warn ? 'text-yellow-300' : 'text-gray-400'">
        <i class="fas fa-lightbulb mr-1" />{{ h.text }}</div>

      <!-- Summary of the session before this one -->
      <div v-if="last" class="rounded bg-gray-900 px-2 py-1">
        <button class="lg-sub w-full text-left" @click="lastOpen = !lastOpen">
          <i class="fas mr-1" :class="lastOpen ? 'fa-caret-down' : 'fa-caret-right'" />Last session: {{ day(last.start) }} {{ clock(last.start) }}–{{ clock(last.end) }}
          <span class="text-gray-500">({{ dur(last.end - last.start) }})</span></button>
        <button v-if="lastOpen" class="ui-btn ui-btn-quiet px-1 mt-0.5" title="Copy the last session as text for Discord" @click="copyLast"><i class="fas fa-copy mr-1" />Copy for Discord</button>
        <div v-if="lastOpen" class="flex flex-wrap gap-x-4 text-gray-400 pt-1">
          <span>Maps: {{ last.maps }}<span v-if="last.maps" class="text-gray-500"> · avg {{ dur(last.mapMs / last.maps) }}</span></span>
          <span :class="last.deaths ? 'text-red-300' : ''">Deaths: {{ last.deaths }}</span>
          <span>Trades: {{ last.trades }}</span>
          <span v-if="last.loot" class="text-yellow-300">Profit: {{ money(last.loot - last.cost) }}<span v-if="last.mapMs > 5 * 60_000"> ({{ money((last.loot - last.cost) / (last.mapMs / 3600000)) }}/h)</span></span>
          <span v-for="l of last.levels" :key="l.char">{{ l.char }}: {{ l.from }} → {{ l.to }}</span>
          <span v-if="last.topZone">Most time: {{ last.topZone.name }} ({{ dur(last.topZone.ms) }})</span>
          <span v-if="last.mechanics.length">{{ last.mechanics.map(([m, n]) => `${m} ×${n}`).join(', ') }}</span>
        </div>
      </div>

      <div v-if="!maps.length && !s.loadCount" class="text-gray-600">
        Nothing yet this session. Maps, league mechanics, deaths and loading times show up here as you play (read from the game's log).
      </div>

      <!-- Deathloom fork (W11): death recap card switch -->
      <label class="flex items-center gap-x-1 text-gray-500" title="When your character dies, a short card over the game says where, how many deaths this map and session, and which mods of the map you checked before it were marked dangerous for your build.">
        <input type="checkbox" :checked="recapOn" @change="toggleRecap(($event.target as HTMLInputElement).checked)" />
        Show a recap card over the game when I die
      </label>
    </div>
  </div>
</template>

<script setup lang="ts">
import { addBestDrop, loadBestDrops, saveBestDrops, takeBestDrop } from './best-drops'
import { gameKey } from '../game-storage'
import { computed, onUnmounted, ref, watch as vueWatch } from 'vue'
import {
  currentMapMs, topZones, sessionAfkMs, emptySession, loadPlaySession, PLAY_SESSION_KEY, savePlaySession, sessionHints, type PlaySession,
  addMapLoot, addDrop, mapProfit, loadMapCost, saveMapCost, isMapCostKey, loadLastSession, keepLastSession, LAST_SESSION_KEY, summarize, loadRecentSessions, RECENT_SESSIONS_KEY
} from './play-session'
import { keepStorage, offerUndo } from '../undo/undo'
import { sessionShareText } from './session-share'
import { loadReminder, saveReminder } from './session-reminder'
import { levelTrend, deathCost, deathFreeStreak, profitPerMap, sparkPoints, timeSplit, compareSessions } from './session-stats'
import { MAP_NOTES_KEY, loadNotes, saveNotes, setNote } from './map-notes'
import { SESSION_GOAL_KEY, parseGoal, goalProgress, type GoalKind, type SessionGoal } from './session-goal'
import { Host } from '@/web/background/IPC'
import { usePoeninja } from '@/web/background/Prices'
import { useMarket } from '@/web/market-history/use-market'
import { AppConfig } from '@/web/Config'
import UiMenu, { type UiMenuItem } from '@/web/ui/UiMenu.vue'
import { CHAR_LEVELS_KEY, currentChar, loadCharLevels } from './char-level'
import FarmNudge from '@/web/market-history/FarmNudge.vue'
import { deathRecapOn, setDeathRecapOn } from './death-recap'
import { FARM_RUNS_KEY, FARM_STRATEGY_KEY, loadFarmRuns, loadSetups, loadStrategy, mergeRuns, runsFromSession } from '@/web/market-history/market-tools'

const s = ref<PlaySession>(loadPlaySession())
const me = ref(currentChar(loadCharLevels())?.name ?? '')
const recapOn = ref(deathRecapOn())
function toggleRecap (on: boolean) {
  recapOn.value = on
  setDeathRecapOn(on)
}
const now = ref(Date.now())
// live map timer: only while the window is shown and you're in a map (keeps
// the Orbhoarder window idle while you play)
const timer = setInterval(() => {
  if (document.visibilityState === 'visible' && (currentMapMs(s.value) != null || watch.value.startedAt)) now.value = Date.now()
}, 1000)

// Stopwatch (Deathloom fork: replaces the upstream Stopwatch widget). Kept per
// window in local storage; runs while the app is closed too (start time based).
const WATCH_KEY = 'orbhoarder.stopwatch'
// afkPaused (N20): paused because AFK mode came on; starts again when it goes off
interface Watch { startedAt: number | null, ms: number, afkPaused?: boolean }
function loadWatch (): Watch {
  try {
    const w = JSON.parse(localStorage.getItem(WATCH_KEY) ?? 'null') as Watch | null
    if (w && typeof w.ms === 'number') return { startedAt: typeof w.startedAt === 'number' ? w.startedAt : null, ms: w.ms, afkPaused: w.afkPaused === true || undefined }
  } catch {}
  return { startedAt: null, ms: 0 }
}
const watch = ref<Watch>(loadWatch())
function saveWatch (w: Watch) {
  watch.value = w
  try { localStorage.setItem(WATCH_KEY, JSON.stringify(w)) } catch {}
}
const watchMs = computed(() => watch.value.ms + (watch.value.startedAt ? Math.max(0, now.value - watch.value.startedAt) : 0))
function toggleWatch () {
  const t = Date.now()
  now.value = t
  const w = watch.value
  saveWatch(w.startedAt ? { startedAt: null, ms: w.ms + t - w.startedAt } : { startedAt: t, ms: w.ms })
}
// Deathloom fork (N20): a running stopwatch pauses at the moment AFK mode came on
// and goes on when it goes off (only one you started; one you paused stays paused)
vueWatch(() => s.value.afkSince, (since) => {
  const w = watch.value
  if (since != null && w.startedAt) {
    saveWatch({ startedAt: null, ms: w.ms + Math.max(0, Math.max(since, w.startedAt) - w.startedAt), afkPaused: true })
  } else if (since == null && w.afkPaused) {
    now.value = Date.now()
    saveWatch({ startedAt: Date.now(), ms: w.ms })
  }
}, { immediate: true })
const afkMs = computed(() => sessionAfkMs(s.value, now.value))
function resetWatch () {
  now.value = Date.now()
  saveWatch({ startedAt: watch.value.startedAt ? Date.now() : null, ms: 0 })
}
const onStorage = (e: StorageEvent) => {
  if (e.key === gameKey(PLAY_SESSION_KEY)) s.value = loadPlaySession()
  if (e.key === gameKey(SESSION_GOAL_KEY)) goal.value = parseGoal(e.newValue)
  if (e.key === gameKey(CHAR_LEVELS_KEY)) me.value = currentChar(loadCharLevels())?.name ?? ''
  if (isMapCostKey(e.key)) cost.value = loadMapCost()
  if (e.key === gameKey(LAST_SESSION_KEY)) last.value = loadLastSession()
  if (e.key === gameKey(RECENT_SESSIONS_KEY)) recentSessions.value = loadRecentSessions()
  if (e.key === WATCH_KEY) watch.value = loadWatch()
  if (e.key === gameKey(FARM_RUNS_KEY)) archived.value = loadFarmRuns()
  if (e.key === FARM_STRATEGY_KEY) strategy.value = loadStrategy()
  if (e.key === gameKey(MAP_NOTES_KEY)) notes.value = loadNotes()
}
window.addEventListener('storage', onStorage)
onUnmounted(() => {
  clearInterval(timer)
  window.removeEventListener('storage', onStorage)
})

// rare actions live in the ⋯ menu (calmer header, 20 Nov 2026)
const menuItems = computed<UiMenuItem[]>(() => [
  { label: 'Copy for Discord', icon: 'fas fa-copy', hint: 'Maps, profit, deaths, levels and drops as text to paste', action: copyNow },
  { divider: true },
  { label: goal.value ? 'Change the session goal' : 'Set a session goal', icon: 'fas fa-flag-checkered', hint: 'Like 10 maps or 5 divines profit', action: openGoal },
  { label: breakHoursSaved.value ? `Break reminder: every ${breakHoursSaved.value} h` : 'Break reminder…', icon: 'fas fa-hourglass-half', hint: 'Off unless you set it', action: openBreak },
  { label: 'Reset the stopwatch', icon: 'fas fa-undo', disabled: !watchMs.value, action: resetWatch },
  { divider: true },
  { label: 'Start a new session', icon: 'fas fa-redo', hint: 'A new one also starts after 2 hours without playing', action: reset }
])

// 22 Dec ideas #15: break reminder (the overlay checks it; this only sets the hours)
const breakHoursSaved = ref(loadReminder().hours)
const breakEdit = ref(false)
const breakHours = ref(0)
function openBreak () {
  breakHours.value = loadReminder().hours
  breakEdit.value = true
}
function saveBreak () {
  const st = loadReminder()
  saveReminder({ ...st, hours: breakHours.value })
  breakHoursSaved.value = breakHours.value
  breakEdit.value = false
}

// idea 15: session goal (kept per game until you remove it)
const goal = ref<SessionGoal | null>(parseGoal(localStorage.getItem(gameKey(SESSION_GOAL_KEY))))
const goalEdit = ref(false)
const goalKind = ref<GoalKind>('maps')
const goalTarget = ref<number>(10)
function openGoal () {
  goalKind.value = goal.value?.kind ?? 'maps'
  goalTarget.value = goal.value?.target ?? 10
  goalEdit.value = true
}
function saveGoal () {
  const g = parseGoal(JSON.stringify({ kind: goalKind.value, target: goalTarget.value }))
  if (!g) return
  goal.value = g
  try { localStorage.setItem(gameKey(SESSION_GOAL_KEY), JSON.stringify(g)) } catch {}
  goalEdit.value = false
}
function clearGoal () {
  goal.value = null
  try { localStorage.removeItem(gameKey(SESSION_GOAL_KEY)) } catch {}
  goalEdit.value = false
}
const goalProg = computed(() => goal.value
  ? goalProgress(goal.value, maps.value.filter(m => m.ms > 0).length, profit.value.loot - profit.value.cost, divine.value ?? null)
  : null)

// backlog #42: the session as text for Discord
const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
function copyText (text: string) {
  Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text } })
  copied.value = true
  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => { copied.value = false }, 1800)
}
const shareGame = () => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const
function copyNow () {
  const cur = s.value
  copyText(sessionShareText({ summary: summarize(cur, cost.value), game: shareGame(), money, dur, maps: cur.maps, drops: cur.drops }))
}
function copyLast () {
  if (last.value) copyText(sessionShareText({ summary: last.value, game: shareGame(), money, dur }))
}

function reset () {
  // backlog #9: Undo puts this session (and the summary of the one before) back
  const restore = keepStorage([gameKey(PLAY_SESSION_KEY), gameKey(LAST_SESSION_KEY)])
  offerUndo('New session started', () => {
    restore()
    s.value = loadPlaySession()
    last.value = loadLastSession()
  })
  keepLastSession(loadPlaySession())
  last.value = loadLastSession()
  s.value = emptySession()
  savePlaySession(s.value)
}

const maps = computed(() => s.value.maps.filter(m => m.ms > 0 || m === s.value.maps[s.value.maps.length - 1]))
const currentMs = computed(() => currentMapMs(s.value, now.value))
const current = computed(() => currentMs.value != null ? s.value.maps[s.value.maps.length - 1] : null)
const done = computed(() => maps.value.filter(m => m !== current.value && m.ms > 0))
// 22 Dec ideas #12: notes per map (per game)
const notes = ref(loadNotes())
const noteEdit = ref('')
const noteText = ref('')
function editNote (name: string) {
  noteEdit.value = name
  noteText.value = notes.value[name]?.text ?? ''
}
function saveNote () {
  notes.value = setNote(loadNotes(), noteEdit.value, noteText.value, Date.now())
  saveNotes(notes.value)
  noteEdit.value = ''
}
// 22 Dec ideas #11 / #16
const trend = computed(() => levelTrend(done.value))
const deathRate = computed(() => deathCost(done.value, cost.value))
// 100 ideas #23, #28
const streak = computed(() => deathFreeStreak(done.value))
const perMap = computed(() => profitPerMap(done.value, cost.value))
const mapWordOne = computed(() => AppConfig().game === 'poe2' ? 'waystone' : 'map')
const mapWordPlural = computed(() => `${mapWordOne.value}s`)
const avgMap = computed(() => done.value.length ? done.value.reduce((a, m) => a + m.ms, 0) / done.value.length : 0)
const perHour = computed(() => {
  const total = done.value.reduce((a, m) => a + m.ms, 0)
  return done.value.length >= 3 && total ? (done.value.length / (total / 3600000)).toFixed(1) : ''
})
const recent = computed(() => done.value.slice(-6).reverse())
const mechanics = computed(() => Object.entries(s.value.mechanics).sort((a, b) => b[1] - a[1]))
const avgLoad = computed(() => s.value.loads.length ? s.value.loads.reduce((a, b) => a + b, 0) / s.value.loads.length : 0)
const hints = computed(() => sessionHints(s.value, now.value))
const zones = computed(() => topZones(s.value, 8, now.value))
// 100 ideas #18
const split = computed(() => timeSplit(Object.fromEntries(topZones(s.value, 1000, now.value).map(z => [z.name, z.ms])), maps.value.reduce((a, m) => a + m.ms, 0), s.value.loads, s.value.loadCount))
const splitParts = computed(() => {
  const t = split.value
  if (!t) return []
  const total = t.maps + t.town + t.loading + t.other
  return [
    { label: AppConfig().game === 'poe2' ? 'Waystones' : 'Maps', ms: t.maps, dot: 'bg-yellow-400' },
    { label: 'Hideout and town', ms: t.town, dot: 'bg-blue-400' },
    { label: 'Loading', ms: t.loading, dot: 'bg-gray-500' },
    { label: 'Other', ms: t.other, dot: 'bg-green-500' }
  ].filter(p => p.ms > 0).map(p => ({ ...p, pct: Math.round(100 * p.ms / total) }))
})

// Map profit
const LOOT_STEPS = [5, 20, 50]
const ninja = usePoeninja()
ninja.queuePricesFetch()
// Deathloom fork (PoE2 parity P1): PoE2 loot is typed in exalted orbs.
// P2: the shared price store gives exalted per divine in PoE2, so +1 div works there too
const poe2 = computed(() => AppConfig().game === 'poe2')
const unit = computed(() => poe2.value ? 'ex' : 'c')
const unitName = computed(() => poe2.value ? 'exalted' : 'chaos')
const divine = computed(() => ninja.xchgRate.value)
const cost = ref(loadMapCost())
const lootInput = ref<number | null>(null)
// the map loot goes on: the one you're in, else the last one finished
const lootTarget = computed(() => current.value ?? done.value[done.value.length - 1] ?? null)
function addLoot (chaos: number) {
  const t = lootTarget.value
  if (t && chaos > 0) s.value = addMapLoot(t.seed, t.code, chaos)
}
function setLoot (chaos: number) {
  const t = lootTarget.value
  if (t) s.value = addMapLoot(t.seed, t.code, chaos, true)
}
// Deathloom fork (W11): drop counter
const market = useMarket()
const dropInput = ref('')
const dropNames = computed(() => [...market.itemIndex.value.keys()].sort())
const drops = computed(() => Object.entries(s.value.drops ?? {}).sort((a, b) => b[1] - a[1]))
function dropPrice (name: string) { return market.itemPrice(name) }
const dropsWorth = computed(() => drops.value.reduce((a, [name, n]) => a + (dropPrice(name) ?? 0) * n, 0))
function countOne (name: string, qty: number) {
  const n = name.trim()
  if (!n) return
  const before = s.value.drops?.[n] ?? 0
  if (qty < 0 && !before) return
  s.value = addDrop(n, qty)
  const p = dropPrice(n)
  if (!p || (s.value.drops?.[n] ?? 0) === before) return
  // 22 Dec idea 31: your best drops this league (Friends → Group, best drops wall)
  const league = AppConfig().leagueId ?? ''
  saveBestDrops(qty > 0 ? addBestDrop(loadBestDrops(), league, n, p, Date.now()) : takeBestDrop(loadBestDrops(), league, n))
  if (qty > 0) addLoot(p)
  else takeLoot(p)
}
function takeLoot (chaos: number) {
  const t = lootTarget.value
  if (t && chaos > 0) s.value = addMapLoot(t.seed, t.code, -chaos)
}

function setCost (v: number) {
  cost.value = Number.isFinite(v) && v > 0 ? v : 0
  saveMapCost(cost.value)
}
const profit = computed(() => mapProfit(s.value, cost.value, now.value))
// Q19: maps from earlier sessions plus this one, for the profit-drop nudge
const archived = ref(loadFarmRuns())
const strategy = ref(loadStrategy())
const farmRuns = computed(() => mergeRuns(archived.value, runsFromSession(s.value.maps, cost.value, undefined, loadSetups())))
function money (chaos: number) {
  const d = divine.value
  if (d && Math.abs(chaos) >= d) return `${(chaos / d).toFixed(1)} div`
  return `${Math.round(chaos)} ${unit.value}`
}

// Last session (summary)
const last = ref(loadLastSession())
// 100 ideas #22: this session against your last few
const recentSessions = ref(loadRecentSessions())
vueWatch(last, () => { recentSessions.value = loadRecentSessions() })
const compare = computed(() => compareSessions(summarize(s.value, cost.value), recentSessions.value))
const lastOpen = ref(false)
function day (at: number) {
  return new Date(at).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })
}

const pace = computed(() => {
  const list = s.value.levels[me.value]
  if (!list || list.length < 2) return null
  const last = list[list.length - 1]
  const prev = list[list.length - 2]
  const steps = list.slice(-6)
  const span = steps[steps.length - 1].at - steps[0].at
  const levels = steps[steps.length - 1].level - steps[0].level
  const perLevel = levels > 0 ? span / levels : 0
  return {
    text: `level ${last.level} took ${dur(Math.max(0, last.at - prev.at) / Math.max(1, last.level - prev.level))}` +
      (perLevel ? ` · ${(3600000 / perLevel).toFixed(1)} levels/h` : ''),
    title: perLevel ? `Last ${levels} levels: ${dur(perLevel)} per level (${(3600000 / perLevel).toFixed(1)} levels/hour)` : ''
  }
})

function dur (ms: number) {
  const sec = Math.round(ms / 1000)
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const ss = String(sec % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
function clock (at: number) {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
</script>
