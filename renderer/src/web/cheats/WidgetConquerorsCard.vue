<template>
  <!-- Deathloom fork (17 Dec 2026): the Conquerors Advisor in short, over the game.
       Shown only on request (Gerhard: "only when opening the conquerors stronghold"):
       the stronghold is an Atlas node and logs nothing, so a hotkey (Settings → Hotkeys)
       shows and hides it, or "Show over the game" in the Advisor tab. Read only and
       click-through: the game keeps focus. PoE2 only. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false">
    <div v-if="card" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 21rem; max-height: 70vh;">
      <div class="flex items-baseline gap-1 mb-1">
        <span class="text-gray-100 font-semibold"><i class="fas fa-chess-rook mr-1 text-gray-500" />{{ card.faction }}</span>
        <span class="text-gray-500">{{ card.fromPlanner ? 'your castle plan' : `best pick for ${goalLabel}` }}</span>
      </div>
      <div class="text-gray-400">Army</div>
      <ul class="pl-2 mb-1">
        <li v-for="s of card.army" :key="s.troop.name" class="text-gray-300"><span class="text-gray-500">{{ ROLE_LABEL[s.role] }}:</span> {{ s.troop.name }}</li>
      </ul>
      <div class="text-gray-400">Build next <span class="text-gray-500">({{ card.left }} left)</span></div>
      <ol v-if="card.next.length" class="pl-2 mb-1 list-decimal list-inside text-gray-300">
        <li v-for="b of card.next" :key="b.i">{{ buildingLine(b) }}</li>
      </ol>
      <div v-else class="pl-2 mb-1 text-green-300">Every building in the plan is built.</div>
      <div class="text-gray-400">What to do for {{ goalLabel }}</div>
      <ul class="list-disc pl-4 mb-1 text-gray-300">
        <li v-for="t of card.todo" :key="t">{{ t }}</li>
      </ul>
      <div class="text-gray-600">{{ card.fromPlanner ? 'Tick buildings off in' : 'Pick "Use this build order" in' }} Reference → League → Conquerors. Hide: {{ hideHint }}.</div>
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
import { isCqData, loadState, DATA_PATH, STATE_KEY, type CqData, type CqState } from './conquerors'
import { GOALS, GOAL_KEY, parseGoal, cardSummary, buildingLine, CARD_SHOW_KEY, CARD_SHOW_EVENT, ROLE_LABEL, type Goal } from './conquerors-advisor'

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
const hideHint = computed(() => AppConfig().pob?.conquerorsCardKey ?? 'Shift+Space, then Hide')

// shown at the last start: wait for the hotkey
props.config.wmWants = 'hide'

async function show () {
  if (!poe2.value) return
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

// hotkey (Settings → Hotkeys): show / hide over the game, the game keeps focus
const key = Host.onEvent('MAIN->CLIENT::widget-action', (e) => {
  if (e.target !== 'conquerors-card') return
  if (props.config.wmWants === 'show') hide()
  else showNow()
})

function onStorage (e: StorageEvent) {
  if (e.key === GOAL_KEY) goal.value = readGoal()
  else if (e.key === STATE_KEY) state.value = loadState()
  else if (e.key === CARD_SHOW_KEY && e.newValue) showNow()
}
window.addEventListener('storage', onStorage)
window.addEventListener(CARD_SHOW_EVENT, showNow)
watch(poe2, (on) => { if (!on) hide() })
onUnmounted(() => {
  key.abort()
  window.removeEventListener('storage', onStorage)
  window.removeEventListener(CARD_SHOW_EVENT, showNow)
})
</script>
