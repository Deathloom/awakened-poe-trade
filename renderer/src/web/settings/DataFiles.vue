<template>
  <!-- Deathloom fork (100 ideas #86, #91, #99): the data files the app refreshes by itself
       and the errors per feature this session -->
  <div class="max-w-2xl px-2 pt-3">
    <div class="flex items-center gap-2 font-medium"><i class="fas fa-database" />Data files
      <button class="ml-auto px-2 py-0.5 rounded bg-gray-700 hover:bg-gray-600 text-sm font-normal" :disabled="busy" :title="busy ? 'Refreshing…' : undefined" @click="refresh">
        <i class="fas fa-sync-alt mr-1" :class="{ 'fa-spin': busy }" />Refresh now</button>
    </div>
    <div class="setting-help mt-0">Game data, prices tiers and texts that update without a new Orbhoarder version. Refresh now downloads them all again (once every 5 minutes at most).</div>
    <div v-if="note" class="text-xs text-yellow-300 mt-1">{{ note }}</div>
    <table v-if="rows.length" class="w-full text-sm mt-1">
      <tr v-for="r of rows" :key="r.name" class="border-t border-gray-700 align-top">
        <td class="py-1 pr-2 whitespace-nowrap">
          <i class="fas text-xs mr-1" :class="TONE[rowState(r, now).tone]" />{{ r.name }}
        </td>
        <td class="py-1 text-gray-400">
          <span class="text-gray-200">{{ r.version ?? 'bundled copy' }}</span> · {{ rowState(r, now).text }}
          <div class="text-xs text-gray-500">from {{ r.source }}</div>
        </td>
      </tr>
    </table>
    <div v-else class="text-gray-500 text-sm">Loading…</div>
    <div class="flex items-center gap-2 font-medium mt-4"><i class="fas fa-exclamation-circle" />Errors this session</div>
    <div v-if="!counts.length" class="text-gray-500 text-sm">No errors or warnings since Orbhoarder started.</div>
    <table v-else class="text-sm mt-1">
      <tr v-for="c of counts" :key="c.feature" class="border-t border-gray-700">
        <td class="py-0.5 pr-4 text-gray-200">{{ c.feature }}</td>
        <td class="py-0.5 pr-4" :class="c.errors ? 'text-red-300' : 'text-gray-500'">{{ c.errors }} error{{ c.errors === 1 ? '' : 's' }}</td>
        <td class="py-0.5" :class="c.warnings ? 'text-yellow-300' : 'text-gray-500'">{{ c.warnings }} warning{{ c.warnings === 1 ? '' : 's' }}</td>
      </tr>
    </table>
    <div class="setting-help">Counted from the error log (above). A repeated warning is written once, with how many times it repeated.</div>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import type { DataStatusRow } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { useNow } from '../ui/use-now'
import { rowState } from './data-files'

const TONE = { ok: 'fa-check text-green-400', warn: 'fa-exclamation-triangle text-yellow-400', idle: 'fa-circle text-gray-600' }
const rows = ref<DataStatusRow[]>([])
const counts = ref<Array<{ feature: string, errors: number, warnings: number }>>([])
const busy = ref(false)
const note = ref('')
const now = useNow(30_000)

let requestId = 900_000
const pending = new Map<number, (e: { data?: DataStatusRow[], counts?: typeof counts.value, refreshed?: boolean }) => void>()
const sub = Host.onEvent('MAIN->CLIENT::tools', (e) => {
  const cb = pending.get(e.requestId)
  if (cb) { pending.delete(e.requestId); cb(e) }
})
onUnmounted(() => { sub.abort() })
function ask (op: 'data-status' | 'data-refresh') {
  return new Promise<{ data?: DataStatusRow[], counts?: typeof counts.value, refreshed?: boolean }>((resolve) => {
    const id = ++requestId
    pending.set(id, resolve)
    Host.sendEvent({ name: 'CLIENT->MAIN::tools', payload: { requestId: id, op } })
  })
}
function take (e: { data?: DataStatusRow[], counts?: typeof counts.value }) {
  rows.value = e.data ?? []
  counts.value = e.counts ?? []
}
ask('data-status').then(take, () => {})
async function refresh () {
  busy.value = true
  note.value = ''
  try {
    const e = await ask('data-refresh')
    take(e)
    if (e.refreshed === false) note.value = 'Refreshed less than 5 minutes ago; try again in a few minutes.'
  } finally { busy.value = false }
}
</script>
