<template>
  <!-- Deathloom fork (N18): Reference → Recent alerts. Every toast and callout of the
       last 7 days (this PC, this game), newest first. -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800 text-xs">
    <div class="flex items-baseline flex-wrap gap-1 px-2 py-1 border-b border-gray-700">
      <span class="lg-head mr-2"><i class="fas fa-history mr-1 text-gray-500" />Recent alerts</span>
      <button v-for="k of kinds" :key="k" class="ui-btn ui-btn-quiet px-1"
        :class="filter === k ? 'text-yellow-300' : 'text-gray-400'" @click="filter = filter === k ? null : k">
        <i class="fas mr-0.5" :class="NOTICE_LABELS[k].icon" />{{ NOTICE_LABELS[k].label }} ({{ counts[k] }})</button>
      <button class="ui-btn ui-btn-quiet ml-auto px-1" :disabled="!list.length" title="Empty the list" @click="clear">
        <i class="fas fa-trash-alt mr-0.5" />Clear</button>
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2 py-1">
      <div v-if="!shown.length" class="text-gray-500 py-2">
        Nothing yet. Trade whispers, price alerts, map warnings for your build, Path of Building problems,
        friends' board matches and new patch notes show up here as they happen (the game and Orbhoarder running).
      </div>
      <div v-for="n of shown" :key="`${n.at}-${n.kind}-${n.text}`" class="flex items-baseline gap-x-2 py-0.5 border-b border-gray-700/50">
        <span class="font-mono text-gray-500 w-20 shrink-0" :title="new Date(n.at).toLocaleString()">{{ when(n.at) }}</span>
        <i class="fas w-4 text-center text-gray-400 shrink-0" :class="NOTICE_LABELS[n.kind].icon" :title="NOTICE_LABELS[n.kind].label" />
        <span class="text-gray-200 break-words min-w-0">{{ n.text }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { gameKey } from '../game-storage'
import { keepStorage, offerUndo } from '../undo/undo'
import { NOTICE_LABELS, NOTICE_LOG_KEY, clearNotices, loadNotices, type Notice, type NoticeKind } from './notice-log'

const list = shallowRef<Notice[]>(loadNotices())
const filter = ref<NoticeKind | null>(null)
const onStorage = (e: StorageEvent) => { if (e.key === gameKey(NOTICE_LOG_KEY)) list.value = loadNotices() }
window.addEventListener('storage', onStorage)
onUnmounted(() => window.removeEventListener('storage', onStorage))

const counts = computed(() => {
  const c = Object.fromEntries(Object.keys(NOTICE_LABELS).map(k => [k, 0])) as Record<NoticeKind, number>
  for (const n of list.value) c[n.kind]++
  return c
})
// only kinds that happened, so the bar stays short
const kinds = computed(() => (Object.keys(NOTICE_LABELS) as NoticeKind[]).filter(k => counts.value[k] > 0))
const shown = computed(() => list.value.filter(n => !filter.value || n.kind === filter.value).slice().reverse())

function when (at: number): string {
  const d = new Date(at)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString([], { weekday: 'short' })} ${time}`
}
function clear () {
  const restore = keepStorage([gameKey(NOTICE_LOG_KEY)])
  offerUndo('Recent alerts cleared', () => { restore(); list.value = loadNotices() })
  clearNotices()
  list.value = []
  filter.value = null
}
</script>
