<template>
  <!-- Deathloom fork (backlog #9): "Cleared. Undo" for 10 s after clearing or deleting -->
  <transition
    enter-active-class="animate__animated animate__fadeIn"
    leave-active-class="animate__animated animate__fadeOut">
    <div v-if="offer" class="undo-toast" role="status" aria-live="polite">
      <div class="undo-toast-box flex items-center gap-x-3 py-1.5 pl-3 pr-1.5 text-sm">
        <span>{{ offer.text }}</span>
        <button class="undo-toast-btn px-2 py-0.5 rounded" @click="undo"><i class="fas fa-undo mr-1" />Undo</button>
        <span class="text-gray-500 tabular-nums w-5 text-right" aria-hidden="true">{{ left }}</span>
        <button class="px-1 text-gray-500 hover:text-gray-200" title="Close" aria-label="Close" @click="dismissUndo(offer.id)"><i class="fas fa-times" /></button>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { undoOffer, takeUndo, dismissUndo } from './undo'

const offer = undoOffer
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
watch(offer, (o) => {
  clearInterval(tick)
  tick = undefined
  if (o) { now.value = Date.now(); tick = setInterval(() => { now.value = Date.now() }, 500) }
}, { immediate: true })
onUnmounted(() => { clearInterval(tick) })

const left = computed(() => offer.value ? Math.max(0, Math.ceil((offer.value.until - now.value) / 1000)) : 0)
function undo () { if (offer.value) takeUndo(offer.value.id) }
</script>

<style>
.undo-toast {
  position: fixed;
  left: 0; right: 0; bottom: 1.25rem;
  display: flex; justify-content: center;
  z-index: 1000;
  pointer-events: none;
}
.undo-toast-box {
  pointer-events: auto;
  background: rgb(var(--g-800));
  color: rgb(var(--g-100));
  border: 1px solid rgb(var(--accent) / 0.55);
  border-radius: calc(0.375rem * var(--round, 1));
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.45);
}
.undo-toast-btn {
  color: rgb(var(--accent));
  background: rgb(var(--accent) / 0.12);
}
.undo-toast-btn:hover { background: rgb(var(--accent) / 0.25); }
</style>
