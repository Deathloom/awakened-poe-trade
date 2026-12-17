<template>
  <!-- Deathloom fork (17 Dec 2026): the Conquerors Advisor in short, over the game.
       Shown only on request (Gerhard: "only when opening the conquerors stronghold"):
       the stronghold is an Atlas node and logs nothing, so a hotkey (Settings → Hotkeys)
       shows and hides it, or "Show over the game" in the Advisor tab. Read only and
       click-through: the game keeps focus. PoE2 only. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false" card>
    <div v-if="card" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 21rem; max-height: 70vh;">
      <div class="flex items-baseline gap-1 mb-1">
        <span class="text-gray-100 font-semibold"><i class="fas fa-chess-rook mr-1 text-gray-500" />{{ card.faction }}</span>
        <span class="text-gray-500">{{ card.fromPlanner ? 'your castle plan' : `best pick for ${goalLabel}` }}</span>
      </div>
      <!-- backlog item 2: page 1 army and buildings, page 2 what to do and your battles -->
      <template v-if="page === 1">
        <div class="text-gray-400">Army</div>
        <ul class="pl-2 mb-1">
          <li v-for="s of card.army" :key="s.troop.name" class="text-gray-300"><span class="text-gray-500">{{ ROLE_LABEL[s.role] }}:</span> {{ s.troop.name }}</li>
        </ul>
        <div class="text-gray-400">Build next <span class="text-gray-500">({{ card.left }} left)</span></div>
        <div v-if="ticked" class="pl-2 text-green-300">Marked built: {{ ticked }}</div>
        <ol v-if="card.next.length" class="pl-2 mb-1 list-decimal list-inside text-gray-300">
          <li v-for="b of card.next" :key="b.i">{{ buildingLine(b) }}</li>
        </ol>
        <div v-else class="pl-2 mb-1 text-green-300">Every building in the plan is built.</div>
      </template>
      <template v-else>
        <div class="text-gray-400">What to do for {{ goalLabel }}</div>
        <ul class="list-disc pl-4 mb-1 text-gray-300">
          <li v-for="t of card.todo" :key="t">{{ t }}</li>
        </ul>
        <div class="text-gray-400">Your battles</div>
        <ul v-if="battles.length" class="pl-2 mb-1 text-gray-300">
          <li v-for="b of battles" :key="b.code">{{ b.name }} <span class="text-gray-500">({{ b.runs }}×, average {{ battleTime(b.avgMs) }})</span></li>
        </ul>
        <div v-else class="pl-2 mb-1 text-gray-500">None seen yet.</div>
      </template>
      <div class="text-gray-600">Page {{ page }} of 2. {{ keyHint }}</div>
    </div>
  </Widget>
</template>

<script lang="ts">
import { CONQUERORS_CARD_SPEC } from '../overlay/widget-specs'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: CONQUERORS_CARD_SPEC
}
</script>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, shallowRef, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'
import { isCqData, loadState, saveState, DATA_PATH, STATE_KEY, type CqData, type CqState } from './conquerors'
import { GOALS, GOAL_KEY, parseGoal, cardSummary, tickNextBuilding, buildingLine, CARD_SHOW_KEY, CARD_SHOW_EVENT, ROLE_LABEL, type Goal } from './conquerors-advisor'
import { BATTLES_KEY, BATTLES_EVENT, loadBattles, summariseBattles, battleTime } from './conquerors-battles'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const wm = inject<WidgetManager>('wm')!

const poe2 = computed(() => AppConfig().game === 'poe2')
const data = shallowRef<CqData | null>(null)
let loading: Promise<void> | null = null
// the app's refreshed copy (main/src/ConquerorsData.ts), else the one bundled with it
function load () {
  loading ??= (async () => {
    for (const url of ['/cq-data/conquerors.json', `${import.meta.env.BASE_URL}${DATA_PATH}`]) {
      try {
        const r = await fetch(url)
        if (!r.ok) continue
        const d: unknown = await r.json()
        if (isCqData(d)) { data.value = d; return }
      } catch {}
    }
    loading = null
  })()
  return loading
}

function readGoal (): Goal { try { return parseGoal(localStorage.getItem(GOAL_KEY)) } catch { return 'start' } }
const goal = ref<Goal>(readGoal())
const state = ref<CqState>(loadState())
const goalLabel = computed(() => GOALS.find(g => g.id === goal.value)?.label.toLowerCase() ?? '')
const card = computed(() => data.value ? cardSummary(data.value, goal.value, state.value) : null)
const cardKey = computed(() => AppConfig().pob?.conquerorsCardKey ?? '')
const builtKey = computed(() => AppConfig().pob?.conquerorsBuiltKey ?? '')
const page = ref<1 | 2>(1)
const keyHint = computed(() => [
  cardKey.value ? `${cardKey.value}: ${page.value === 1 ? 'next page' : 'hide'}.` : 'Hide: Shift+Space, then Hide.',
  builtKey.value ? `${builtKey.value}: mark the next building built.` : ''
].filter(Boolean).join(' '))
const ticked = ref('')
const battles = shallowRef(summariseBattles(loadBattles()).slice(0, 4))
const reloadBattles = () => { battles.value = summariseBattles(loadBattles()).slice(0, 4) }

// shown at the last start: wait for the hotkey
props.config.wmWants = 'hide'

async function show () {
  if (!poe2.value) return
  page.value = 1
  ticked.value = ''
  reloadBattles()
  goal.value = readGoal()
  state.value = loadState()
  await load()
  if (!card.value) return
  // on top of other cards (no wm.show: that would close an open price check)
  if (props.config.wmWants !== 'show') wm.bringToTop(props.config.wmId)
  props.config.wmWants = 'show'
}
function hide () { props.config.wmWants = 'hide' }
function showNow () { show().catch(() => {}) }

// hotkey (Settings → Hotkeys): show, second page, hide; the game keeps focus
const key = Host.onEvent('MAIN->CLIENT::widget-action', (e) => {
  if (e.target === 'conquerors-card') {
    if (props.config.wmWants !== 'show') showNow()
    else if (page.value === 1) page.value = 2
    else hide()
  } else if (e.target === 'conquerors-built') {
    tickNow().catch(() => {})
  }
})
// backlog item 5: tick the next building off (the Castle planner sees it through storage)
async function tickNow () {
  if (!poe2.value) return
  if (props.config.wmWants !== 'show') await show()
  if (!data.value) return
  const r = tickNextBuilding(data.value, goal.value, loadState())
  page.value = 1
  if (!r) { ticked.value = ''; return }
  saveState(r.state)
  state.value = r.state
  ticked.value = r.building.name
}

function onStorage (e: StorageEvent) {
  if (e.key === GOAL_KEY) goal.value = readGoal()
  else if (e.key === STATE_KEY) state.value = loadState()
  else if (e.key === CARD_SHOW_KEY && e.newValue) showNow()
  else if (e.key === BATTLES_KEY) reloadBattles()
}
window.addEventListener('storage', onStorage)
window.addEventListener(CARD_SHOW_EVENT, showNow)
window.addEventListener(BATTLES_EVENT, reloadBattles)
watch(poe2, (on) => { if (!on) hide() })
onUnmounted(() => {
  key.abort()
  window.removeEventListener('storage', onStorage)
  window.removeEventListener(CARD_SHOW_EVENT, showNow)
  window.removeEventListener(BATTLES_EVENT, reloadBattles)
})
</script>
