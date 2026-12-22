<template>
  <!-- Deathloom fork: Friends → Goals. The group's league goals and everyone's
       progress, entered by hand. Shared through build sharing (opt-in) or a
       share string pasted in chat. PoE1 and PoE2 keep their own boards. -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
    <div class="max-w-3xl p-3 space-y-3">
      <div class="text-gray-400">
        Set league goals with your friends and tick off your own progress by hand (nothing is read from the game).
        Share them with your build-sharing group, or copy a share string into chat; a friend pastes it to get the same
        goals and see your progress.
      </div>

      <div class="flex flex-wrap items-center gap-x-6 gap-y-1">
        <label class="flex items-center gap-1" :title="files.available ? 'Goes to your build-sharing group with the next Push; turning it off removes the file' : 'Set up Friends → Build sharing first'">
          <input type="checkbox" :checked="share.goals" :disabled="!files.available" @change="setGroupShare({ goals: ($event.target as HTMLInputElement).checked })">Share my goals with my group</label>
        <span v-if="!files.available" class="text-gray-500 text-xs">(needs Friends → Build sharing; share strings work without it)
          <button class="ui-btn ui-btn-quiet text-xs" @click="setSub('friends', 'sharing')"><i class="fas fa-cloud" />Open Build sharing</button></span>
        <button class="ui-btn ui-btn-quiet ml-auto" title="Read the group's files again (Pull in Build sharing gets new ones)" @click="listGroupFiles"><i class="fas fa-redo mr-1" />Refresh</button>
      </div>

      <div class="rounded bg-gray-900 p-2">
        <div class="lg-head mb-1"><i class="fas fa-bullseye mr-1 text-gray-500" />League goals<span class="text-gray-500 text-xs font-normal ml-2">{{ gameLabel }} · {{ league || 'any league' }}</span></div>
        <div v-if="!table.rows.length" class="text-gray-500 text-xs mb-1">No goals yet: add one below, pick an idea, or paste a friend's share string.</div>
        <div v-for="g of table.rows" :key="g.id" class="border-t border-gray-800 py-1">
          <div class="flex items-center gap-2">
            <input v-if="g.target === 1" type="checkbox" :checked="(board.mine[g.id] ?? 0) >= 1" title="Done" @change="set(g.id, ($event.target as HTMLInputElement).checked ? 1 : 0)">
            <span class="flex-1 min-w-0 truncate" :class="{ 'text-green-400': (board.mine[g.id] ?? 0) >= g.target }">{{ g.text }}</span>
            <template v-if="g.target > 1">
              <button class="ui-btn ui-btn-quiet px-1" title="One less" aria-label="One less" @click="set(g.id, (board.mine[g.id] ?? 0) - 1)"><i class="fas fa-minus" /></button>
              <input type="number" min="0" :max="g.target" class="w-16 bg-gray-800 rounded px-1 text-right" :value="board.mine[g.id] ?? 0" @change="set(g.id, Number(($event.target as HTMLInputElement).value))">
              <span class="text-gray-500 text-xs">/ {{ g.target }}</span>
              <button class="ui-btn ui-btn-quiet px-1" title="One more" aria-label="One more" @click="set(g.id, (board.mine[g.id] ?? 0) + 1)"><i class="fas fa-plus" /></button>
            </template>
            <span class="text-gray-500 text-xs w-16 text-right" title="Players who finished it">{{ g.done }}/{{ g.total }} done</span>
            <button class="ui-btn ui-btn-quiet px-1" title="Remove this goal from your board (your progress on it goes too)" aria-label="Remove this goal from your board (your progress on it goes too)" @click="remove(g.id)"><i class="fas fa-times" /></button>
          </div>
          <div class="flex flex-wrap gap-x-3 gap-y-0.5 text-xs mt-0.5 pl-1">
            <span v-for="p of g.players" :key="p.player" class="flex items-center gap-1" :title="p.own ? 'You' : `${p.source === 'group' ? 'From the group file' : 'From a pasted share string'}, ${agoText(p.at, now)}`">
              <span class="inline-block w-12 h-1.5 rounded bg-gray-700 overflow-hidden"><span class="block h-full" :class="p.value >= g.target ? 'bg-green-500' : 'bg-yellow-500'" :style="{ width: pct(p.value, g.target) + '%' }" /></span>
              <span :class="p.own ? 'text-yellow-300' : 'text-gray-300'">{{ p.player }}</span>
              <span class="text-gray-500">{{ p.value >= g.target ? '✓' : (g.target > 1 ? `${p.value}/${g.target}` : '–') }}</span>
            </span>
          </div>
        </div>

        <form class="flex flex-wrap items-center gap-2 mt-2" @submit.prevent="add(newText, newTarget)">
          <input v-model="newText" class="flex-1 min-w-[12rem] bg-gray-800 rounded px-2 py-0.5" :maxlength="MAX_TEXT" placeholder="New goal, e.g. Kill the Maven">
          <label class="text-xs text-gray-400" title="1 = done or not; more = count it (divines, bosses, levels)">Target <input v-model.number="newTarget" type="number" min="1" :max="MAX_TARGET" class="w-16 bg-gray-800 rounded px-1 text-right"></label>
          <button class="ui-btn" type="submit" :disabled="!newText.trim() || full"><i class="fas fa-plus mr-1" />Add</button>
        </form>
        <div class="flex flex-wrap gap-1 mt-1 text-xs">
          <span class="text-gray-500">Sets:</span>
          <button v-for="s of sets" :key="s.set.name" class="ui-btn ui-btn-quiet px-1 py-0" :disabled="full || !s.missing" :title="`${s.set.hint}: ${s.set.goals.map(g => g.text).join(', ')}`" @click="addSet(s.set)">
            <i class="fas fa-layer-group mr-1" />{{ s.set.name }}<span v-if="s.missing && s.missing < s.set.goals.length" class="text-gray-500"> (+{{ s.missing }})</span><span v-if="!s.missing" class="text-gray-500"> ✓</span></button>
        </div>
        <div class="flex flex-wrap gap-1 mt-1 text-xs">
          <span class="text-gray-500">Ideas:</span>
          <button v-for="i of ideas" :key="i.text" class="ui-btn ui-btn-quiet px-1 py-0" :disabled="full" @click="add(i.text, i.target)">{{ i.text }}{{ i.target > 1 ? ` (${i.target})` : '' }}</button>
        </div>
        <div v-if="full" class="text-yellow-300 text-xs mt-1">That's the most goals a board holds ({{ MAX_GOALS }}).</div>
      </div>

      <div v-if="table.others.length" class="rounded bg-gray-900 p-2">
        <div class="lg-head mb-1"><i class="fas fa-users mr-1 text-gray-500" />Friends' goals you don't track</div>
        <div v-for="o of table.others" :key="o.id" class="flex items-baseline gap-2 text-xs py-0.5 border-t border-gray-800">
          <span class="flex-1 min-w-0 truncate">{{ o.text }}<span v-if="o.target > 1" class="text-gray-500"> ({{ o.target }})</span></span>
          <span class="text-gray-400">{{ o.players.join(', ') }}</span>
          <button class="ui-btn ui-btn-quiet px-1 py-0" :disabled="full" @click="addGoalObj(o)"><i class="fas fa-plus mr-1" />Add</button>
        </div>
      </div>

      <div class="rounded bg-gray-900 p-2 space-y-1">
        <div class="lg-head"><i class="fas fa-share-alt mr-1 text-gray-500" />Share string</div>
        <div class="flex flex-wrap items-center gap-2">
          <label class="text-xs text-gray-400">Your name <input v-model="name" class="w-32 bg-gray-800 rounded px-1" maxlength="40" @change="setGoalName(name)"></label>
          <button class="ui-btn" :disabled="!board.goals.length" @click="copyShare"><i class="fas fa-copy mr-1" />{{ copied ? 'Copied' : 'Copy my goals + progress' }}</button>
        </div>
        <form class="flex items-center gap-2" @submit.prevent="importPasted">
          <input v-model="pasteText" class="flex-1 min-w-0 bg-gray-800 rounded px-2 py-0.5 font-mono text-xs" :placeholder="`Paste a friend's ${SHARE_PREFIX}… string`">
          <button class="ui-btn" type="submit" :disabled="!pasteText.trim()"><i class="fas fa-file-import mr-1" />Import</button>
        </form>
        <div v-if="importMsg" class="text-xs" :class="importOk ? 'text-green-400' : 'text-red-400'">{{ importMsg }}</div>
        <div v-if="pastedNames.length" class="flex flex-wrap items-center gap-2 text-xs">
          <span class="text-gray-500">Pasted progress:</span>
          <span v-for="p of pastedNames" :key="p" class="flex items-center gap-1">{{ p }}<button class="ui-btn ui-btn-quiet px-1 py-0" :title="`Forget ${p}'s pasted progress`" :aria-label="`Forget ${p}'s pasted progress`" @click="forget(p)"><i class="fas fa-times" /></button></span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { setSub } from '../desktop/view-route'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useNow } from '@/web/ui/use-now'
import { gameKey } from '../game-storage'
import { groupFiles, groupShare, listGroupFiles, setGroupShare } from './group-share-store'
import { goalBoard, reloadGoalBoard, saveGoalBoard, goalGame, goalLeague, goalName, setGoalName, currentGoalShare, GOAL_BOARD_KEY } from './goal-board-store'
import {
  addGoal, removeGoal, setProgress, forgetPlayer, encodeShare, decodeShare, importShare, readShare, goalTable, pct,
  GOAL_IDEAS, GOAL_SETS, addGoalSet, setMissing, type GoalSet, MAX_GOALS, MAX_TEXT, MAX_TARGET, SHARE_PREFIX, type Goal, type GoalShare
} from './goal-board'
import { agoText } from './friends-feed'

listGroupFiles()
reloadGoalBoard()
const files = groupFiles
const share = groupShare
const board = goalBoard
const now = useNow(60_000)

const game = computed(() => goalGame())
const league = computed(() => goalLeague())
watch(league, reloadGoalBoard)
const gameLabel = computed(() => game.value === 'poe2' ? 'PoE2' : 'PoE1')
const ideas = computed(() => GOAL_IDEAS[game.value].filter(i => !board.value.goals.some(g => g.text.toLowerCase() === i.text.toLowerCase())))
const full = computed(() => board.value.goals.length >= MAX_GOALS)
// 100 ideas #66: one click adds a whole set
const sets = computed(() => GOAL_SETS[game.value].map(set => ({ set, missing: setMissing(board.value, set) })))
function addSet (set: GoalSet) {
  const next = addGoalSet(board.value, set)
  if (next !== board.value) saveGoalBoard(next)
}

// the group's goal files; the player folder name is who it is
const shares = computed(() => files.value.files.flatMap((f): Array<GoalShare & { own: boolean }> => {
  if (f.kind !== 'goals') return []
  const s = readShare(f.data)
  return s ? [{ ...s, player: f.player, at: f.at, own: f.own }] : []
}))
const table = computed(() => goalTable(board.value, shares.value, game.value, league.value, now.value))
const pastedNames = computed(() => Object.keys(board.value.pasted).sort())

const newText = ref('')
const newTarget = ref(1)
function add (text: string, target: number) {
  const next = addGoal(board.value, text, target)
  if (next !== board.value) { saveGoalBoard(next); newText.value = ''; newTarget.value = 1 }
}
function addGoalObj (g: Goal) { add(g.text, g.target) }
function remove (id: string) { saveGoalBoard(removeGoal(board.value, id)) }
function set (id: string, v: number) { saveGoalBoard(setProgress(board.value, id, v)) }
function forget (p: string) { saveGoalBoard(forgetPlayer(board.value, p)) }

const name = ref(goalName())
const copied = ref(false)
async function copyShare () {
  setGoalName(name.value)
  try {
    await navigator.clipboard.writeText(encodeShare(currentGoalShare()))
    copied.value = true
    setTimeout(() => { copied.value = false }, 1500)
  } catch {}
}

const pasteText = ref('')
const importMsg = ref('')
const importOk = ref(false)
function importPasted () {
  const s = decodeShare(pasteText.value)
  if (!s) { importOk.value = false; importMsg.value = `That isn't a goal share string (it starts with ${SHARE_PREFIX}).`; return }
  if (s.game !== game.value) { importOk.value = false; importMsg.value = `That string is for ${s.game === 'poe2' ? 'PoE2' : 'PoE1'}: switch game first.`; return }
  const r = importShare(board.value, s, 'Friend')
  saveGoalBoard(r.board)
  pasteText.value = ''
  importOk.value = true
  importMsg.value = `${r.player}: ${r.added} new goal${r.added === 1 ? '' : 's'} added, progress shown.` +
    (s.league && league.value && s.league !== league.value ? ` (Their league is ${s.league}.)` : '')
}

// another window (or a game / league switch) changed the board
function onStorage (e: StorageEvent) { if (e.key === gameKey(GOAL_BOARD_KEY)) reloadGoalBoard() }
onMounted(() => window.addEventListener('storage', onStorage))
onUnmounted(() => window.removeEventListener('storage', onStorage))
</script>
