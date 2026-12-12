<template>
  <!-- Deathloom fork (backlog #11): a short card over the game when your character levels
       up and there is something to do: points to spend, gems usable from this level,
       a new levelling tree. Read only and click-through; Shift+Space to move or hide it. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false">
    <div v-if="ping" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 18rem; max-height: 50vh;">
      <div class="text-gray-100 font-semibold mb-1">
        <i class="fas fa-arrow-circle-up mr-1 text-yellow-400" />Level {{ ping.level }}
      </div>
      <div v-if="ping.unspent" class="text-gray-300">
        {{ ping.unspent }} passive point{{ ping.unspent === 1 ? '' : 's' }} to spend<template v-if="ping.next.length">:
          <span class="text-gray-100">{{ ping.next.join(', ') }}</span></template>
      </div>
      <div v-if="ping.gems.length" class="mt-1">
        <div class="text-gray-200">Usable now</div>
        <div v-for="g of ping.gems" :key="g.name">
          <span :class="g.support ? 'text-gray-300' : 'text-green-300'">{{ g.name }}</span><span v-if="g.where" class="text-gray-500">, {{ g.where }}</span>
        </div>
      </div>
      <div v-if="ping.swap" class="mt-1">
        <div class="text-gray-200">Next levelling tree: "{{ ping.swap.title }}"</div>
        <div v-if="ping.swap.add.length" class="text-green-400">+ {{ ping.swap.add.join(', ') }}</div>
        <div v-if="ping.swap.drop.length" class="text-red-300">− {{ ping.swap.drop.join(', ') }}</div>
      </div>
      <!-- backlog #14: resistances now and after the next campaign penalty -->
      <div v-if="gaps && (gaps.now.length || gaps.next)" class="mt-1">
        <div v-if="gaps.now.length" class="text-red-300">Resistances under {{ RES_CAP }}% now: {{ fmtGaps(gaps.now) }}</div>
        <div v-if="gaps.next" class="text-yellow-300">{{ gaps.next.label[0].toUpperCase() + gaps.next.label.slice(1) }}: {{ fmtGaps(gaps.next.gaps) }}</div>
        <div v-if="gaps.first" class="text-gray-300">Fix {{ gaps.first.toLowerCase() }} resistance first.</div>
      </div>
      <div class="text-gray-600 mt-1">{{ fromPlan ? 'From your Path of Building build and the game log.' : 'From the game log.' }} Off: Levelling tab, top right.</div>
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from '../overlay/interfaces'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: {
    type: 'level-ping',
    instances: 'single',
    initInstance: (): WidgetT & { anchor: Anchor } => ({
      wmId: 0,
      wmType: 'level-ping',
      wmTitle: '{icon=fa-arrow-circle-up}',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['menu::skip'],
      anchor: { pos: 'tl', x: 2, y: 30 }
    })
  } satisfies WidgetSpec
}
</script>

<script setup lang="ts">
import { inject, onUnmounted, ref, watch } from 'vue'
import type { PobPlan } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { parseLogLine } from './game-log'
import { currentChar, loadCharLevels, progressOf } from './char-level'
import { loadCampaignStep, questPassivesBefore } from './campaign-route'
import { loadQuestGemData, planQuestGems } from './quest-gems'
import { levelPing, levelPingOn, pingWorthShowing, spentPassives, LEVEL_PING_ON_KEY, type LevelPing } from './level-ping'
import { actGaps, fmtGaps, gapKey, gapShown, hasGaps, markGapShown, poe1Penalty, poe2Penalty, RES_CAP, type ActGaps } from './act-gaps'
import { fetchBuildProfile } from '../pob/build-notes'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const wm = inject<WidgetManager>('wm')!

const SHOW_MS = 15_000
const ping = ref<LevelPing | null>(null)
const fromPlan = ref(false)
const gaps = ref<ActGaps | null>(null)
let applied: 'show' | 'hide' = 'hide'
let hideTimer: ReturnType<typeof setTimeout> | undefined
let buildTimer: ReturnType<typeof setTimeout> | undefined

function set (want: 'show' | 'hide') {
  applied = want
  if (want === 'show' && props.config.wmWants !== 'show') wm.bringToTop(props.config.wmId)
  props.config.wmWants = want
}
props.config.wmWants = 'hide'
watch([() => props.config, () => props.config.wmWants], ([config, wants], [oldConfig]) => {
  // settings saved in another window replace the whole config: keep the state
  if (config !== oldConfig) {
    if (config.wmWants !== applied) config.wmWants = applied
    return
  }
  if (wants === 'hide') applied = 'hide'
})
function hide () {
  clearTimeout(hideTimer)
  if (applied === 'show') set('hide')
}

// the levelling plan for this level, asked from Path of Building with ids of our own
// (the planner panel ignores the reply); the tree picked by hand per build is kept
const PHASE_KEY = 'deathloom.plan-phase.v1'
const PLAN_ID_BASE = 2_000_000_000
let planSeq = 0
function phaseFor (build: string | undefined): string | undefined {
  if (!build) return undefined
  try { const v = JSON.parse(localStorage.getItem(PHASE_KEY) ?? '{}'); return typeof v?.[build] === 'string' ? v[build] : undefined } catch { return undefined }
}
function askPlan (level: number, questPoints: number, phase?: string): Promise<{ plan: PobPlan | null, build?: string }> {
  const requestId = PLAN_ID_BASE + (++planSeq)
  return new Promise((resolve) => {
    const stop = (v: { plan: PobPlan | null, build?: string }) => { clearTimeout(timer); sub.abort(); resolve(v) }
    const sub = Host.onEvent('MAIN->CLIENT::pob-plan', (e) => {
      if (e.requestId === requestId) stop({ plan: e.ok ? e.plan ?? null : null, build: e.build?.name })
    })
    const timer = setTimeout(() => { stop({ plan: null }) }, 10_000)
    try {
      Host.sendEvent({ name: 'CLIENT->MAIN::pob-plan', payload: { requestId, level, questPoints, phase } })
    } catch { stop({ plan: null }) }
  })
}

const game = () => AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
let asked = 0
// the level each character was last seen at (several level-ups in one batch: one card)
const lastSeen = new Map<string, number>()
async function onLevel (name: string, level: number, from: number) {
  if (!levelPingOn()) return
  const ask = ++asked
  // the level recorder saves the same lines (after the campaign route loads): wait for it
  let levels = loadCharLevels()
  for (let i = 0; i < 8 && (levels.chars.find(c => c.name === name)?.level ?? 0) < level; i++) {
    await new Promise(resolve => setTimeout(resolve, 750))
    levels = loadCharLevels()
  }
  const me = currentChar(levels)
  if (!me || me.name !== name || ask !== asked) return
  const p = progressOf(levels, name)
  // quest points only when known: typed in, or counted by the log from level 2 or by /passives
  const questPoints = levels.questPoints ?? (p && (p.firstLevel <= 2 || p.questsExact) ? p.passives : null)
  const guess = questPoints ?? (game() === 'poe1' ? questPassivesBefore(loadCampaignStep()) : 0)
  let { plan, build } = await askPlan(level, guess)
  const want = phaseFor(build)
  if (plan && want && plan.phases[plan.phase - 1]?.title !== want && plan.phases.some(ph => ph.title === want)) {
    plan = (await askPlan(level, guess, want)).plan
  }
  let quests = null
  if (plan?.className && game() === 'poe1') {
    try { quests = planQuestGems(await loadQuestGemData(), plan.className, plan.gems) } catch {}
  }
  // backlog #14: resistance gaps from the build's saved stats (PoE2 only when the act is known)
  let g: ActGaps | null = null
  const act = p?.lastAct ?? null
  const nowPen = game() === 'poe1' ? poe1Penalty(p?.kitava) : poe2Penalty(act, Boolean(p?.endgame))
  if (game() === 'poe1' || act != null || p?.endgame) {
    try {
      const prof = await fetchBuildProfile()
      g = actGaps(prof?.profile?.stats, game(), prof?.profile?.resPenalty, nowPen, act, Boolean(p?.endgame))
    } catch {}
  }
  if (ask !== asked || !levelPingOn()) return
  const next = levelPing(level, from, questPoints == null ? null : level - 1 + questPoints, spentPassives(p), plan, quests)
  // the gaps make a card of their own once per character and penalty step
  const key = g && hasGaps(g) ? gapKey(name, nowPen, g.next?.penalty ?? null) : ''
  const newGaps = key !== '' && !gapShown(key)
  if (!pingWorthShowing(next) && !newGaps) return
  if (newGaps) markGapShown(key)
  ping.value = next
  gaps.value = hasGaps(g) ? g : null
  fromPlan.value = plan != null
  set('show')
  clearTimeout(hideTimer)
  hideTimer = setTimeout(hide, SHOW_MS)
}

let pending: { char: string, level: number, from: number } | null = null
const sub = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  for (const line of e.lines) {
    const ev = parseLogLine(line, AppConfig().language, game())
    if (ev?.type !== 'level') continue
    const seen = lastSeen.get(ev.char)
    // first level-up seen this run, or a jump: only this level
    const from = pending?.char === ev.char ? pending.from : (seen != null && seen < ev.level && ev.level - seen <= 5 ? seen : ev.level - 1)
    lastSeen.set(ev.char, ev.level)
    pending = { char: ev.char, level: ev.level, from }
    // the level recorder handles the same lines; give it a moment to save
    clearTimeout(buildTimer)
    buildTimer = setTimeout(() => {
      const p = pending
      pending = null
      if (p) onLevel(p.char, p.level, p.from).catch(() => {})
    }, 600)
  }
})

function onStorage (e: StorageEvent) {
  if (e.key === LEVEL_PING_ON_KEY && !levelPingOn()) hide()
}
window.addEventListener('storage', onStorage)
onUnmounted(() => {
  sub.abort()
  clearTimeout(hideTimer)
  clearTimeout(buildTimer)
  window.removeEventListener('storage', onStorage)
})
</script>
