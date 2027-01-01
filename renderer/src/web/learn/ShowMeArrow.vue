<template>
  <!-- Deathloom fork (1 Jan 2027, "show me where"): an arrow and a ring on the control a Help link opened -->
  <div v-if="rect" class="absolute inset-0 z-50 pointer-events-none" aria-hidden="true">
    <div class="absolute rounded-md ring-2 ring-accent tour-ring"
      :style="{ left: `${rect.left - 3}px`, top: `${rect.top - 3}px`, width: `${rect.width + 6}px`, height: `${rect.height + 6}px` }" />
    <div class="absolute text-accent text-2xl show-me-bob" :style="arrowStyle"><i class="fas" :class="below ? 'fa-arrow-up' : 'fa-arrow-down'" /></div>
  </div>
  <span v-if="rect" class="sr-only" role="status">{{ label }}</span>
</template>

<script setup lang="ts">
import { computed, onUnmounted, shallowRef, watch } from 'vue'
import { pointRequest } from '../help/help-nav'
import { SHOW_ME_FIND_MS, SHOW_ME_STAY_MS } from './show-me'

const rect = shallowRef<DOMRect | null>(null)
const label = shallowRef('')
let timer: ReturnType<typeof setInterval> | undefined
let hide: ReturnType<typeof setTimeout> | undefined

function stop () {
  if (timer) clearInterval(timer)
  if (hide) clearTimeout(hide)
  timer = hide = undefined
}
function clear () { stop(); rect.value = null; window.removeEventListener('pointerdown', clear, true) }

watch(pointRequest, (key) => {
  if (!key) return
  pointRequest.value = null
  clear()
  const started = Date.now()
  timer = setInterval(() => {
    const el = document.querySelector<HTMLElement>(`[data-tour="${key}"]`)
    const r = el?.getBoundingClientRect()
    if (r && r.width > 0) {
      el!.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      rect.value = el!.getBoundingClientRect()
      label.value = `Here: ${el!.textContent?.trim().slice(0, 40) ?? ''}`
      stop()
      hide = setTimeout(clear, SHOW_ME_STAY_MS)
      // any click ends it early
      window.addEventListener('pointerdown', clear, true)
    } else if (Date.now() - started > SHOW_ME_FIND_MS) stop()
  }, 150)
})
onUnmounted(clear)

// the arrow sits above the control, or below it when the control is near the top
const below = computed(() => (rect.value?.top ?? 0) < 48)
const arrowStyle = computed(() => {
  const r = rect.value!
  const left = `${r.left + r.width / 2 - 10}px`
  return below.value ? { left, top: `${r.bottom + 6}px` } : { left, top: `${r.top - 36}px` }
})
</script>

<style scoped>
.show-me-bob { animation: show-me-bob 0.8s ease-in-out infinite alternate; }
@keyframes show-me-bob { from { transform: translateY(0) } to { transform: translateY(6px) } }
@media (prefers-reduced-motion: reduce) { .show-me-bob { animation: none; } }
</style>
