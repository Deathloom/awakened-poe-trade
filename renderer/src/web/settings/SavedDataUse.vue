<template>
  <!-- Deathloom fork (backlog idea 40): how much saved panel data this PC holds -->
  <div>
    <div :class="use.warn ? 'text-yellow-400' : 'text-gray-300'">
      Saved panel data on this PC: <b>{{ fmtBytes(use.total) }}</b> of about {{ fmtBytes(STORAGE_LIMIT_BYTES) }} ({{ Math.round(use.share * 100) }}%).
    </div>
    <div v-if="use.warn" class="text-yellow-400">That's close to the limit. New notes, runs or trades may not save until something is cleared, so save a backup and clear an old log below.</div>
    <div class="setting-help mt-0">Logs are capped (farming runs and trades at 2,000 each), so this stays small. The biggest items:</div>
    <div v-for="it of use.top" :key="it.key" class="flex gap-x-2">
      <span class="text-gray-300 truncate" :title="it.key">{{ storageLabel(it.key) }}</span>
      <span class="ml-auto text-gray-500 tabular-nums">{{ fmtBytes(it.bytes) }}</span>
    </div>
    <button class="ui-btn mt-1" @click="refresh"><i class="fas fa-sync-alt mr-1" />Check again</button>
  </div>
</template>

<script setup lang="ts">
import { shallowRef } from 'vue'
import { storageUse, storageLabel, fmtBytes, STORAGE_LIMIT_BYTES, type StorageUse } from './storage-usage'

function read (): StorageUse {
  const entries: Array<[string, string]> = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k) entries.push([k, localStorage.getItem(k) ?? ''])
    }
  } catch {}
  return storageUse(entries)
}

const use = shallowRef(read())
function refresh () { use.value = read() }
</script>
