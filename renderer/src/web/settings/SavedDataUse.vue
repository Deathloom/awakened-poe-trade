<template>
  <!-- Deathloom fork (backlog idea 40): how much saved panel data this PC holds -->
  <!-- 100 ideas #98: every saved list, with Clear (Undo for 10 seconds) -->
  <div>
    <div :class="use.warn ? 'text-yellow-400' : 'text-gray-300'">
      Saved panel data on this PC: <b>{{ fmtBytes(use.total) }}</b> of about {{ fmtBytes(STORAGE_LIMIT_BYTES) }} ({{ Math.round(use.share * 100) }}%).
    </div>
    <div v-if="use.warn" class="text-yellow-400">That's close to the limit. New notes, runs or trades may not save until something is cleared, so save a backup and clear an old log below.</div>
    <div class="setting-help mt-0">Logs are capped (farming runs and trades at 2,000 each), so this stays small. {{ all ? 'Everything saved, biggest first:' : 'The biggest items:' }}</div>
    <div v-for="it of shown" :key="it.key" class="flex items-center gap-x-2">
      <span class="text-gray-300 truncate" :title="it.key">{{ storageLabel(it.key) }}</span>
      <span class="ml-auto text-gray-500 tabular-nums">{{ fmtBytes(it.bytes) }}</span>
      <button v-if="clearableKey(it.key)" class="ui-btn ui-btn-quiet px-1 py-0 text-xs" :class="{ 'ui-btn-danger': confirm === it.key }"
        :title="confirm === it.key ? 'Click again to clear it (Undo for 10 seconds)' : 'Clear this saved list'" @click="clear(it.key)">{{ confirm === it.key ? 'Clear? Click again' : 'Clear' }}</button>
    </div>
    <div class="flex gap-2 mt-1">
      <button class="ui-btn" @click="refresh"><i class="fas fa-sync-alt mr-1" />Check again</button>
      <button class="ui-btn ui-btn-quiet" @click="all = !all">{{ all ? 'Show the biggest only' : `Show all (${count})` }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { storageUse, storageLabel, fmtBytes, clearableKey, STORAGE_LIMIT_BYTES, type StorageUse } from './storage-usage'
import { offerUndo, keepStorage } from '../undo/undo'

function entries (): Array<[string, string]> {
  const out: Array<[string, string]> = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k) out.push([k, localStorage.getItem(k) ?? ''])
    }
  } catch {}
  return out
}
function read (): StorageUse { return storageUse(entries()) }

const use = shallowRef(read())
const everything = shallowRef(storageUse(entries(), 1000))
const all = ref(false)
const shown = computed(() => all.value ? everything.value.top : use.value.top)
const count = computed(() => everything.value.top.length)
function refresh () { use.value = read(); everything.value = storageUse(entries(), 1000) }

const confirm = ref<string | null>(null)
function clear (key: string) {
  if (!clearableKey(key)) return
  if (confirm.value !== key) { confirm.value = key; return }
  confirm.value = null
  const restore = keepStorage([key])
  try { localStorage.removeItem(key) } catch {}
  refresh()
  offerUndo(`Cleared ${storageLabel(key)}`, () => { restore(); refresh() })
}
</script>
