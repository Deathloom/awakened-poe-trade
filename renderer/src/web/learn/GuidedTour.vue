<template>
  <!-- Deathloom fork (new-player mode, 22 Dec 2026): a "do it" tour from Learn → Tours.
       Opens the real place, rings the real control and, on a waiting step, ticks by
       itself once Orbhoarder sees you did it. The window stays usable under it. -->
  <div class="absolute inset-0 z-50 pointer-events-none" role="dialog" aria-modal="false" :aria-label="tour?.title ?? 'Tour'">
    <div v-if="rect" class="absolute rounded-md ring-2 ring-accent tour-ring"
      :style="{ left: `${rect.left - 3}px`, top: `${rect.top - 3}px`, width: `${rect.width + 6}px`, height: `${rect.height + 6}px` }" />
    <div v-if="tour && cur" class="absolute bg-gray-800 text-gray-200 rounded border border-gray-600 shadow-lg p-3 leading-snug pointer-events-auto" :style="cardStyle">
      <div class="flex items-center mb-1">
        <span class="text-base"><i class="fas mr-2 text-accent" :class="tour.icon" />{{ cur.title }}</span>
        <span class="ml-auto text-xs text-gray-500">{{ step + 1 }} / {{ tour.steps.length }}</span>
      </div>
      <div class="mb-2">{{ cur.body }}</div>
      <div v-if="cur.wait" class="mb-2 text-sm" :class="waited ? 'text-green-400' : 'text-gray-400'">
        <i class="fas mr-1" :class="waited ? 'fa-check' : 'fa-hourglass-half'" />{{ waited ? 'Done, nice.' : 'Waiting for you… (or press Skip)' }}
      </div>
      <div class="flex items-center gap-2">
        <button class="text-sm text-gray-400 hover:text-gray-100" @click="close(false)">End tour</button>
        <button v-if="step > 0" class="ml-auto px-3 rounded bg-gray-700 hover:bg-gray-600" @click="go(-1)">Back</button>
        <button ref="nextEl" class="px-3 rounded bg-accent/30 ring-1 ring-accent/60 hover:bg-accent/50 text-gray-100" :class="step === 0 ? 'ml-auto' : ''"
          @click="last ? close(true) : go(1)">{{ last ? 'Done' : cur.wait && !waited ? 'Skip' : 'Next' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import type { PriceCheckWidget } from '@/web/overlay/widgets'
import { openView } from '../help/help-nav'
import { useNow } from '../ui/use-now'
import { loadMemos } from '../price-check/trade/last-checked'
import { loadLedger } from '../companion/ledger'
import { loadCharLevels, currentChar } from '../companion/char-level'
import { currentPlan } from '../pob/plan-store'
import { guidedTour, markTourDone } from './tour-store'
import { tourList, tourStart, waitDone, type TourFacts } from './tours'

const pc = AppConfig<PriceCheckWidget>('price-check')
const priceKey = pc?.hotkey ? `${pc.hotkeyHold} + ${pc.hotkey}` : (pc?.hotkeyLocked ?? 'the Check key (Settings → Hotkeys)')
const overlayKey = AppConfig().overlayKey || 'Shift + Space'
const tour = computed(() => tourList(AppConfig().game === 'poe2' ? 'poe2' : 'poe1', { priceKey, overlayKey }).find(t => t.id === guidedTour.value))
const step = ref(0)
const cur = computed(() => tour.value?.steps[step.value])
const last = computed(() => tour.value != null && step.value >= tour.value.steps.length - 1)

// what Orbhoarder sees, read again every 2 s while the tour is open
const now = useNow(2000)
const plans = ref(0)
watch(currentPlan, (p, old) => { if (p && p !== old) plans.value++ })
function count (fn: () => number): number { try { return fn() } catch { return 0 } }
const facts = computed<TourFacts>(() => {
  return {
    at: now.value,
    priceChecks: count(() => Object.keys(loadMemos()).length),
    buildLoaded: plans.value,
    trades: count(() => loadLedger().length),
    charLevel: count(() => currentChar(loadCharLevels())?.level ?? 0)
  }
})
const start = shallowRef<TourFacts>(tourStart(facts.value))
const waited = computed(() => cur.value?.wait != null && waitDone(cur.value.wait, start.value, facts.value))

const rect = shallowRef<DOMRect | null>(null)
const nextEl = ref<HTMLElement>()
const CARD_W = 340
function measure () {
  const key = cur.value?.target
  const el = key ? document.querySelector<HTMLElement>(`[data-tour="${key}"]`) : null
  const r = el?.getBoundingClientRect()
  rect.value = r && r.width > 0 ? r : null
}
const cardStyle = computed(() => {
  const r = rect.value
  const w = Math.min(CARD_W, window.innerWidth - 16)
  if (!r) return { width: `${w}px`, right: '16px', bottom: '16px' }
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))
  return { width: `${w}px`, left: `${left}px`, top: `${Math.min(r.bottom + 12, window.innerHeight - 220)}px` }
})

watch([step, tour], async () => {
  if (cur.value?.go) openView(cur.value.go)
  start.value = tourStart(facts.value)
  await nextTick(); await nextTick()
  measure()
  nextEl.value?.focus()
}, { immediate: true })
// the page under a step can still be loading: measure again for a moment
watch(now, measure)

function go (d: number) {
  const n = tour.value?.steps.length ?? 0
  step.value = Math.max(0, Math.min(n - 1, step.value + d))
}
function close (done: boolean) {
  if (done && tour.value) markTourDone(tour.value.id)
  guidedTour.value = null
}
function onKey (e: KeyboardEvent) {
  if (e.key === 'Escape') { close(false); e.preventDefault() }
}
onMounted(() => { window.addEventListener('keydown', onKey); window.addEventListener('resize', measure) })
onUnmounted(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', measure) })
</script>

<style scoped>
html:not(.lg-motion-off) .tour-ring { transition: left 0.2s, top 0.2s, width 0.2s, height 0.2s; }
</style>
