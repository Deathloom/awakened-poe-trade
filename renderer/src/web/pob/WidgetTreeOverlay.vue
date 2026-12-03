<template>
  <!-- Deathloom fork (Gerhard 2 Dec 2026): the build's passives drawn over the game's
       own passive tree. Click-through while you play; Shift+Space shows the bar to line
       it up (drag / wheel or two clicks), step along the levelling order or hide it.
       Screen only: nothing is read from the game and nothing is clicked for you. -->
  <div class="absolute inset-0" :style="{ pointerEvents: aligning ? 'auto' : 'none', zIndex: aligning ? 900 : undefined }"
    @mousedown="onDown" @mousemove="onMove" @mouseup="onUp" @mouseleave="onUp" @wheel.prevent="onWheel">
    <canvas ref="canvasRef" class="absolute inset-0" :style="{ opacity, cursor: aligning ? (twoPoint ? 'crosshair' : 'grab') : undefined }" />
    <div v-if="wm.active.value" class="absolute left-1/2 top-2 -translate-x-1/2 widget-default-style px-2 py-1 text-xs flex flex-wrap items-center gap-x-3 gap-y-1"
      style="pointer-events: auto; z-index: 901; max-width: 90vw;" @mousedown.stop @wheel.stop>
      <span class="text-gray-200 font-semibold"><i class="fas fa-project-diagram mr-1" />Tree over the game</span>
      <span v-if="error" class="text-red-400">{{ error }}</span>
      <span v-else-if="loading && !layout" class="text-gray-400">Loading the tree from Path of Building…</span>
      <template v-else-if="drawn">
        <span v-if="treeTitle" class="text-gray-400" title="The tree picked in the Build tab">{{ treeTitle }}</span>
        <span><i class="fas fa-circle text-cyan-300" /> next</span>
        <span><i class="fas fa-circle text-orange-400" /> to take ({{ drawn.todo }})</span>
        <tree-stepper v-if="step" :pos="step.pos" :len="step.len" @step="doStep" />
      </template>
      <span class="flex-1" />
      <button class="ui-btn ui-btn-quiet" :class="{ 'text-yellow-300': aligning && !twoPoint }"
        title="Line it up: open the passive tree in game (P), then drag this picture and turn the wheel until the rings sit on the game's passives. Click again when done."
        @click="toggleAlign"><i class="fas fa-arrows-alt" />{{ aligning && !twoPoint ? 'Done' : 'Line up' }}</button>
      <button class="ui-btn ui-btn-quiet" :class="{ 'text-yellow-300': twoPoint }"
        title="Line up with two clicks per passive: click a ring here, then the same passive in the game's tree; then a second one far from the first."
        :disabled="!drawn?.marks.length" @click="startTwoPoint"><i class="fas fa-crosshairs" />2 points</button>
      <button class="ui-btn ui-btn-quiet" title="Start over: the build's passives fill the screen" @click="resetView"><i class="fas fa-expand" /></button>
      <button class="ui-btn ui-btn-quiet" :class="{ 'text-yellow-300': showHave }" title="Also show the passives you have already taken (faint green)"
        @click="showHave = !showHave"><i class="fas fa-check-circle" /></button>
      <label class="inline-flex items-center gap-1 text-gray-400" title="How see-through the drawing is">
        <i class="fas fa-adjust" /><input v-model.number="opacity" type="range" min="0.2" max="1" step="0.05" class="w-16">
      </label>
      <button class="ui-btn ui-btn-quiet" title="Reload the build from Path of Building" :disabled="loading" @click="request"><i class="fas fa-sync-alt" :class="{ 'fa-spin': loading }" /></button>
      <button class="ui-btn ui-btn-quiet" title="Hide (hotkey in Settings → Hotkeys)" @click="wm.hide(config.wmId)"><i class="fas fa-times" /></button>
      <div v-if="aligning" class="basis-full text-gray-400">{{ alignHint }}</div>
    </div>
  </div>
</template>

<script lang="ts">
import type { WidgetSpec } from '../overlay/interfaces'
import type { Widget as WidgetT } from '../overlay/widgets'

export default {
  widget: {
    type: 'tree-overlay',
    instances: 'single',
    initInstance: (): WidgetT => ({
      wmId: 0,
      wmType: 'tree-overlay',
      wmTitle: '{icon=fa-project-diagram}',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: []
    })
  } satisfies WidgetSpec
}
</script>

<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PobPlan, PobTreeAlloc, PobTreeMapLayout } from '@ipc/types'
import type { Widget as IWidget, WidgetManager } from '../overlay/interfaces'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { currentChar, loadCharLevels } from '../companion/char-level'
import { getStep, moveStep, treeSteps } from './tree-steps'
import { orderKey } from './tree-step-logic'
import {
  type OverlayMark, type OverlayView, fitView, markAt, overlayMarks, pan, radiusOf, solveTwoPoint,
  toScreen, validView, viewKey, zoomAt
} from './tree-overlay'
import TreeStepper from '../ui/TreeStepper.vue'

const props = defineProps<{ config: IWidget }>()
const wm = inject<WidgetManager>('wm')!
const shown = computed(() => props.config.wmWants === 'show')

// ---- settings (this PC): alignment per game and screen size, look ----
const KEY = 'deathloom.tree-overlay.v1'
interface Saved { views: Record<string, OverlayView>, showHave: boolean, opacity: number }
function load (): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const views: Record<string, OverlayView> = {}
    for (const [k, view] of Object.entries(v?.views ?? {})) if (validView(view)) views[k] = view
    return { views, showHave: v?.showHave === true, opacity: typeof v?.opacity === 'number' ? Math.min(1, Math.max(0.2, v.opacity)) : 0.85 }
  } catch { return { views: {}, showHave: false, opacity: 0.85 } }
}
const saved = load()
const views = shallowRef<Record<string, OverlayView>>(saved.views)
const showHave = ref(saved.showHave)
const opacity = ref(saved.opacity)
function save () {
  // keep the last 12 game / resolution combinations
  const entries = Object.entries(views.value).slice(-12)
  try { localStorage.setItem(KEY, JSON.stringify({ views: Object.fromEntries(entries), showHave: showHave.value, opacity: opacity.value })) } catch {}
}
watch([showHave, opacity], () => { save(); draw() })

const game = computed(() => (AppConfig() as { game?: string } | null)?.game ?? 'poe1')
const key = computed(() => viewKey(game.value, wm.size.value.width, wm.size.value.height))
const view = computed<OverlayView | null>(() => views.value[key.value] ?? null)
function setView (v: OverlayView) {
  // newest last (the oldest are dropped on save)
  views.value = { ...Object.fromEntries(Object.entries(views.value).filter(([k]) => k !== key.value)), [key.value]: v }
  save()
  draw()
}

// ---- data: the build's tree (pob-tree-map) and the levelling order (pob-plan) ----
const loading = ref(false)
const error = ref<string | null>(null)
const layout = shallowRef<PobTreeMapLayout | null>(null)
let version: string | undefined
const alloc = shallowRef<PobTreeAlloc | undefined>(undefined)
const plan = shallowRef<PobPlan | null>(null)
// unlike the panels' small counters, so a tree map in this window never takes our reply
const rid = (n: number) => (((Date.now() & 0x3ffffff) * 8 + n) | 0)
let mapReq = 0
let planReq = 0

const lsMap = Host.onEvent('MAIN->CLIENT::pob-tree-map', (e) => {
  if (e.requestId !== mapReq) return
  loading.value = false
  if (!e.ok) { error.value = (e.error ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, ''); return }
  error.value = null
  if (e.layout) { layout.value = e.layout; version = e.version }
  alloc.value = e.alloc
  draw()
})
// Deathloom fork (Gerhard 3 Dec 2026): draw the tree picked in the Build tab
// (the build's loadout), not the levelling tree picked in Next steps. When that
// tree is one of the build's levelling trees, step along its levelling order.
let buildsReq = 0
const treeTitle = ref<string | undefined>(undefined)
const lsPlan = Host.onEvent('MAIN->CLIENT::pob-plan', (e) => {
  if (e.requestId !== planReq) return
  const p = e.ok ? e.plan : undefined
  // PoB falls back to the first levelling tree when the title isn't one of them
  plan.value = p && treeTitle.value != null && p.phases[p.phase - 1]?.title === treeTitle.value ? p : null
  draw()
})
function requestPlan () {
  const levels = loadCharLevels()
  planReq = rid(3)
  Host.sendEvent({
    name: 'CLIENT->MAIN::pob-plan',
    payload: { requestId: planReq, level: currentChar(levels)?.level ?? 1, questPoints: levels.questPoints ?? 0, phase: treeTitle.value }
  })
}
function request () {
  loading.value = true
  mapReq = rid(1)
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-tree-map', payload: { requestId: mapReq, haveVersion: layout.value ? version : undefined } })
  // which tree the Build tab has picked; the plan follows from the reply
  buildsReq = rid(5)
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-builds', payload: { requestId: buildsReq } })
}
const lsBuilds = Host.onEvent('MAIN->CLIENT::pob-builds', (e) => {
  if (e.requestId === buildsReq) {
    const lo = e.ok ? e.loadouts : undefined
    treeTitle.value = lo?.trees.find(t => t.id === lo.active.spec)?.title
    requestPlan()
    return
  }
  // another build / loadout picked in this window: follow it while shown
  if (e.ok && shown.value) request()
})
// picked in the desktop window (Build tab) or by the played character: every window hears this
const lsChar = Host.onEvent('MAIN->CLIENT::pob-character', () => { if (shown.value) request() })
watch(shown, (v) => { if (v) { request(); nextTick(draw).catch(() => {}) } else stopAlign() })
watch(game, () => { layout.value = null; plan.value = null; if (shown.value) request() })
if (shown.value) request()

// hotkey (Settings → Hotkeys): show / hide over the game, the game keeps focus
const lsKey = Host.onEvent('MAIN->CLIENT::widget-action', (e) => {
  if (e.target !== 'tree-overlay') return
  if (props.config.wmWants === 'show') wm.hide(props.config.wmId)
  else wm.show(props.config.wmId)
})

// ---- what to draw ----
const step = computed(() => {
  const p = plan.value
  if (!p) return null
  // re-run when a step moves (this or another window)
  if (!treeSteps.value) return null
  const k = orderKey('tree', [...(Array.isArray(p.keptIds) ? p.keptIds : []), -1, ...p.order.map(n => n.id)])
  const len = p.order.length
  return { key: k, len, pos: Math.min(getStep(k) ?? 0, len) }
})
function doStep (delta: number) {
  const st = step.value
  if (st) moveStep(st.key, st.pos, delta, st.len)
}
const drawn = computed(() => {
  const lay = layout.value
  if (!lay) return null
  const p = plan.value; const st = step.value
  if (p && st) {
    const kept = Array.isArray(p.keptIds) ? p.keptIds : []
    const order = p.order.map(n => n.id)
    return overlayMarks(lay, new Set([...kept, ...order]), new Set([...kept, ...order.slice(0, st.pos)]), order.slice(st.pos, st.pos + 5), showHave.value)
  }
  if (!alloc.value) return null
  return overlayMarks(lay, new Set(alloc.value.ids), new Set(), [], showHave.value)
})
watch(drawn, () => draw())

// ---- canvas ----
const canvasRef = ref<HTMLCanvasElement | null>(null)
function currentView (): OverlayView | null {
  const v = view.value
  if (v) return v
  const d = drawn.value
  if (!d) return null
  return fitView(d.marks.map(m => [m.x, m.y]), wm.size.value.width, wm.size.value.height)
}
let raf = 0
function draw () {
  if (raf) return
  raf = requestAnimationFrame(() => { raf = 0; paint() })
}
function paint () {
  const c = canvasRef.value
  if (!c) return
  const w = wm.size.value.width; const h = wm.size.value.height
  const dpr = window.devicePixelRatio || 1
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
    c.style.width = `${w}px`; c.style.height = `${h}px`
  }
  const ctx = c.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const d = drawn.value; const v = currentView()
  if (!shown.value || !d || !v) return
  // path lines first
  ctx.lineCap = 'round'
  for (const [x1, y1, x2, y2, done] of d.links) {
    const [ax, ay] = toScreen(v, x1, y1); const [bx, by] = toScreen(v, x2, y2)
    if (Math.max(ax, bx) < -20 || Math.min(ax, bx) > w + 20 || Math.max(ay, by) < -20 || Math.min(ay, by) > h + 20) continue
    ctx.strokeStyle = done ? 'rgba(74, 222, 128, 0.35)' : 'rgba(251, 146, 60, 0.55)'
    ctx.lineWidth = Math.max(1.5, 6 * v.s)
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke()
  }
  const order = (m: OverlayMark) => m.state === 'next' ? 2 : m.state === 'todo' ? 1 : 0
  for (const m of [...d.marks].sort((a, b) => order(a) - order(b))) {
    const [x, y] = toScreen(v, m.x, m.y)
    const r = Math.max(m.state === 'next' ? 7 : 4, radiusOf(m.kind) * v.s * 1.25)
    if (x < -r || x > w + r || y < -r || y > h + r) continue
    ctx.lineWidth = m.state === 'next' ? 3 : 2
    ctx.strokeStyle = m.state === 'next' ? '#67e8f9' : m.state === 'todo' ? '#fb923c' : 'rgba(74, 222, 128, 0.5)'
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
    if (m.state === 'next' && m.no != null) {
      const fs = Math.max(11, Math.min(18, r))
      ctx.font = `bold ${fs}px sans-serif`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(8, 11, 18, 0.85)'
      ctx.beginPath(); ctx.arc(x + r * 0.9, y - r * 0.9, fs * 0.65, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#67e8f9'
      ctx.fillText(String(m.no), x + r * 0.9, y - r * 0.9 + 0.5)
    }
  }
  // two-point picks so far
  for (const p of picks.value) {
    if (p.screen) {
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(p.screen[0] - 8, p.screen[1]); ctx.lineTo(p.screen[0] + 8, p.screen[1])
      ctx.moveTo(p.screen[0], p.screen[1] - 8); ctx.lineTo(p.screen[0], p.screen[1] + 8); ctx.stroke()
    }
    const [x, y] = toScreen(v, p.mark.x, p.mark.y)
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(x, y, Math.max(9, radiusOf(p.mark.kind) * v.s * 1.6), 0, Math.PI * 2); ctx.stroke()
  }
}
watch(() => [wm.size.value.width, wm.size.value.height, key.value], () => draw())
onMounted(() => draw())

// ---- lining up (overlay active only) ----
const aligning = ref(false)
const twoPoint = ref(false)
interface Pick { mark: OverlayMark, screen?: [number, number] }
const picks = shallowRef<Pick[]>([])
const alignHint = computed(() => {
  if (!twoPoint.value) return 'Open the passive tree in game (P) first. Drag to move, wheel to zoom, until the rings sit on the game\'s passives. Lined up once, it stays for this screen size; if you move the game\'s tree, drag again.'
  const p = picks.value
  if (p.length === 0) return '1 of 4: click a ring on this picture (a notable or keystone is easiest).'
  if (p.length === 1 && !p[0].screen) return `2 of 4: now click ${p[0].mark.name || 'that passive'} where the game shows it.`
  if (p.length === 1) return '3 of 4: click a second ring, far from the first.'
  return `4 of 4: now click ${p[1].mark.name || 'that passive'} where the game shows it.`
})
watch(() => wm.active.value, (a) => { if (!a) stopAlign() })
function toggleAlign () {
  if (aligning.value && !twoPoint.value) { stopAlign(); return }
  aligning.value = true; twoPoint.value = false; picks.value = []
  draw()
}
function startTwoPoint () {
  aligning.value = true; twoPoint.value = true; picks.value = []
  draw()
}
function stopAlign () {
  // keep what is on screen (also the first-time fit)
  if (aligning.value && !view.value) { const v = currentView(); if (v) setView(v) }
  aligning.value = false; twoPoint.value = false; picks.value = []
  draw()
}
function resetView () {
  const d = drawn.value
  if (!d) return
  setView(fitView(d.marks.map(m => [m.x, m.y]), wm.size.value.width, wm.size.value.height))
}
let dragFrom: [number, number] | null = null
function onDown (e: MouseEvent) {
  if (!aligning.value || e.button !== 0) return
  const v = currentView()
  if (!v) return
  if (twoPoint.value) { pickAt(v, e.clientX, e.clientY); return }
  dragFrom = [e.clientX, e.clientY]
}
function onMove (e: MouseEvent) {
  if (!dragFrom) return
  const v = currentView()
  if (!v) return
  setView(pan(v, e.clientX - dragFrom[0], e.clientY - dragFrom[1]))
  dragFrom = [e.clientX, e.clientY]
}
function onUp () { dragFrom = null }
function onWheel (e: WheelEvent) {
  if (!aligning.value || twoPoint.value) return
  const v = currentView()
  if (!v) return
  // fine steps: the game's zoom has few levels, this has to match any of them
  setView(zoomAt(v, e.clientX, e.clientY, e.deltaY < 0 ? 1.03 : 1 / 1.03))
}
function pickAt (v: OverlayView, sx: number, sy: number) {
  const p = picks.value
  const last = p[p.length - 1]
  if (!last || last.screen) {
    const m = markAt(v, drawn.value?.marks ?? [], sx, sy)
    if (!m || (last && last.mark.id === m.id)) return
    picks.value = [...p, { mark: m }]
  } else {
    picks.value = [...p.slice(0, -1), { mark: last.mark, screen: [sx, sy] }]
    if (picks.value.length === 2) {
      const [a, b] = picks.value
      const next = solveTwoPoint([a.mark.x, a.mark.y], a.screen!, [b.mark.x, b.mark.y], b.screen!)
      if (next) setView(next)
      stopAlign()
      return
    }
  }
  draw()
}

onUnmounted(() => {
  lsMap.abort(); lsPlan.abort(); lsBuilds.abort(); lsChar.abort(); lsKey.abort()
  if (raf) cancelAnimationFrame(raf)
})
</script>
