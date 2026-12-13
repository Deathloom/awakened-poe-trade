<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): a short first-time tip with an arrow at the
       thing it is about. Shows once (onboarding/hints.ts), one at a time; Got it, × or
       Esc dismisses it. Drawn on the page's top layer so a scrolling bar can't cut it off. -->
  <Teleport to="body">
    <div v-if="show" ref="boxEl" class="first-hint" :class="{ 'first-hint-free': !pos }" :style="boxStyle"
      role="status" aria-live="polite">
      <span v-if="pos" class="first-hint-arrow" :class="pos.above ? 'first-hint-arrow-down' : 'first-hint-arrow-up'" :style="{ left: `${pos.arrow}px` }" />
      <div class="flex items-start gap-x-2">
        <i class="fas fa-lightbulb first-hint-icon" aria-hidden="true" />
        <span class="flex-1">{{ text }}</span>
        <button class="first-hint-x" title="Dismiss (Esc)" aria-label="Dismiss tip" @click="dismiss"><i class="fas fa-times" /></button>
      </div>
      <div class="flex justify-end mt-1">
        <button class="ui-btn ui-btn-primary px-2 py-0.5 text-xs" @click="dismiss">Got it</button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import type { PriceCheckWidget } from '@/web/overlay/widgets'
import { DEFAULT_PALETTE_KEY } from '@/web/palette/palette-index'
import { tourOpen } from '@/web/onboarding/tour-state'
import { desktopSetupShown } from '@/web/setup/setup-state'
import { whatsNewOpen } from '@/web/whats-new/whats-new-state'
import { currentHint, dismissHint, dropHint, fillKeys, hintFor, onHintChange, wantHint } from '@/web/onboarding/hints'

const props = defineProps<{
  // a key of HINTS (onboarding/hints.ts); no entry there = nothing shows
  id: string
  // data-tour key of the element the arrow points at (the hint's own target wins)
  target?: string
}>()

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
const def = computed(() => hintFor(props.id, game.value))
const keys = computed(() => {
  const cfg = AppConfig()
  const pc = AppConfig<PriceCheckWidget>('price-check')
  return {
    paletteKey: cfg.pob?.paletteKey === undefined ? DEFAULT_PALETTE_KEY : cfg.pob.paletteKey,
    overlayKey: cfg.overlayKey,
    priceKey: pc?.hotkey ? `${pc.hotkeyHold} + ${pc.hotkey}` : null,
    sheetKey: cfg.pob?.hotkeySheetKey
  }
})
const text = computed(() => def.value ? fillKeys(def.value.text, keys.value) : '')

// which hint shows in this window (one at a time)
const now = ref<string | null>(currentHint())
const offChange = onHintChange(() => {
  now.value = currentHint()
  // Show tips again: ask once more
  if (def.value && now.value !== props.id) wantHint(props.id)
})
// not while the tour, the setup guide or What's new is open (they sit above it)
const show = computed(() => Boolean(def.value) && now.value === props.id && !tourOpen.value && !desktopSetupShown.value && !whatsNewOpen.value)

let shownAt = 0
function leave (id: string) {
  // on screen for a moment counts as seen; a hint only queued comes back next time
  dropHint(id, shownAt > 0 && Date.now() - shownAt > 1500)
  shownAt = 0
}
watch(() => props.id, (id, old) => {
  if (old) leave(old)
  if (def.value) wantHint(id)
})
onMounted(() => { if (def.value) wantHint(props.id) })
onUnmounted(() => {
  offChange()
  leave(props.id)
})
function dismiss () {
  shownAt = 0
  dismissHint(props.id)
}

// ---- where it sits: under (or above) its target, else bottom right ----
const boxEl = ref<HTMLElement>()
const pos = ref<{ left: number, top: number, arrow: number, above: boolean } | null>(null)
const W = 288
function place () {
  const key = def.value?.target ?? props.target
  const el = key ? document.querySelector<HTMLElement>(`[data-tour="${key}"]`) : null
  const r = el?.getBoundingClientRect()
  if (!r || r.width === 0 || r.height === 0) { pos.value = null; return }
  const w = Math.min(W, window.innerWidth - 16)
  const h = boxEl.value?.offsetHeight ?? 90
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))
  const above = r.bottom + 10 + h > window.innerHeight && r.top - 10 - h > 0
  const top = above ? r.top - 10 - h : r.bottom + 10
  pos.value = { left, top, arrow: Math.max(10, Math.min(w - 20, r.left + r.width / 2 - left - 6)), above }
}
const boxStyle = computed(() => pos.value
  ? { left: `${pos.value.left}px`, top: `${pos.value.top}px`, width: `${Math.min(W, window.innerWidth - 16)}px` }
  : { width: `${Math.min(W, window.innerWidth - 16)}px` })

function onKey (e: KeyboardEvent) {
  // a dialog that already handled this Esc keeps it
  if (e.key !== 'Escape' || !show.value || e.defaultPrevented) return
  e.stopPropagation()
  dismiss()
}
// shown, or another tip took this place while shown (sub-tab switched): time it and place it again
watch([show, () => props.id], async ([on]) => {
  if (!on) return
  shownAt = Date.now()
  await nextTick()
  place()
  // measured once more with its real height
  await nextTick()
  place()
}, { immediate: true })
const onResize = () => { if (show.value) place() }
window.addEventListener('resize', onResize)
window.addEventListener('keydown', onKey)
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKey)
})
</script>

<style>
.first-hint {
  position: fixed;
  z-index: 60;
  padding: 0.5rem 0.6rem;
  font-size: 0.875rem;
  line-height: 1.35;
  color: rgb(var(--g-100));
  background: rgb(var(--g-800));
  border: 1px solid rgb(var(--accent) / 0.7);
  border-radius: calc(0.375rem * var(--round, 1));
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.5);
  animation: first-hint-in 0.2s ease-out;
}
.first-hint-free { right: 1rem; bottom: 1rem; }
.first-hint-icon { color: rgb(var(--accent)); margin-top: 0.15rem; }
.first-hint-x { color: rgb(var(--g-400)); padding: 0 0.15rem; }
.first-hint-x:hover, .first-hint-x:focus-visible { color: rgb(var(--g-100)); }
.first-hint-arrow {
  position: absolute;
  width: 12px; height: 12px;
  background: rgb(var(--g-800));
  transform: rotate(45deg);
}
.first-hint-arrow-up { top: -7px; border-left: 1px solid rgb(var(--accent) / 0.7); border-top: 1px solid rgb(var(--accent) / 0.7); }
.first-hint-arrow-down { bottom: -7px; border-right: 1px solid rgb(var(--accent) / 0.7); border-bottom: 1px solid rgb(var(--accent) / 0.7); }
@keyframes first-hint-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .first-hint { animation: none; } }
html.lg-motion-off .first-hint { animation: none; }
</style>
