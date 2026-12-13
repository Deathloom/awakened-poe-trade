<template>
  <!-- Deathloom fork (PoE2 parity P3): loot filter add-on from the PoE2 Shopping list.
       Same add-on as PoE1 (main/src/LootFilterFiles.ts), PoE2's own filter folder. -->
  <div class="mx-2 mb-1 p-2 rounded border border-gray-700 bg-gray-900 shrink-0 space-y-1">
    <div class="flex items-center gap-2">
      <span class="text-gray-300">Loot filter add-on: pick your filter</span>
      <button class="ui-btn ui-btn-quiet ml-auto" :class="{ 'ui-btn-on': help }" title="How it works" aria-label="How it works" @click="help = !help"><i class="fas fa-question" /></button>
      <button class="ui-btn ui-btn-quiet" title="Close" aria-label="Close" @click="emit('close')"><i class="fas fa-times" /></button>
    </div>
    <div v-if="help" class="text-gray-400">
      Orbhoarder writes a new file next to your filter in Documents\My Games\Path of Exile 2, <i>"your filter + Orbhoarder.filter"</i>: first a few Show blocks
      (big text, a coloured border, a beam and a minimap star) for what's on this list (uniques by their base type, currency, runes, omens and the like by name),
      then your filter copied unchanged. Your own file is never changed. Tick <i>Keep it updated</i> after making it to rewrite it when the list changes.
      Filters from the website (online filters) can't be used: download the filter file into the folder first.
    </div>
    <div class="text-gray-500">{{ wantsLine }}</div>
    <div v-if="busy" class="text-gray-500"><i class="fas fa-spinner fa-spin mr-1" />Working…</div>
    <div v-else-if="error" class="text-red-400">{{ error }}</div>
    <div v-if="written" class="text-gray-200">
      Wrote <b>{{ written }}</b>. In game: <b>Options</b>, <b>Item filter</b>, pick <b>{{ written.replace(/\.filter$/i, '') }}</b> (press the refresh button next to the list if it's not there yet).
      <span v-if="refused.length" class="text-gray-500"> Left out (not a known item name, or odd characters): {{ refused.join(', ') }}.</span>
      <label class="flex items-center gap-1 mt-1 text-gray-300" title="Also in Settings → Loot filter">
        <input type="checkbox" :checked="lfSettings.auto && lfSettings.source === source" @change="setLfSettings({ source, auto: ($event.target as HTMLInputElement).checked })">
        Keep it updated: write it again when this list changes. In game, reload the filter to see changes.</label>
    </div>
    <div v-if="!busy && !written && filters.length" class="flex flex-wrap gap-1">
      <button v-for="f of filters" :key="f" class="ui-btn" :disabled="!total" :title="`Make “${f.replace(/\.filter$/i, '')} + Orbhoarder” from this one`" @click="make(f)">{{ f.replace(/\.filter$/i, '') }}</button>
    </div>
    <div v-else-if="!busy && !written && !error" class="text-gray-500">No .filter files in {{ folder || 'the game folder' }}. Save your filter there first.</div>
    <div v-if="folder" class="text-gray-600 truncate" :title="folder">{{ folder }}</div>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { Host } from '@/web/background/IPC'
import { lfSettings, setLfSettings, lfEdits } from './loot-filter-store'
import { usePoe2LootWants } from './poe2-loot-wants'
import type { SellEntry } from './market-tools'

const props = defineProps<{ list: SellEntry[] }>()
const emit = defineEmits<{ close: [] }>()

const { checked, total, wantsLine } = usePoe2LootWants(() => props.list)
const help = ref(false)
const busy = ref(true)
const error = ref('')
const written = ref('')
const source = ref('')
const folder = ref('')
const filters = ref<string[]>([])
const refused = ref<string[]>([])

let reqId = 700000 + Math.floor(Math.random() * 100000)
const off = Host.onEvent('MAIN->CLIENT::loot-filter', (e) => {
  if (e.requestId !== reqId) return
  busy.value = false
  error.value = e.ok ? '' : (e.error ?? 'Something went wrong.')
  if (e.folder) folder.value = e.folder
  if (e.filters) filters.value = e.filters
  if (e.written) {
    written.value = e.written
    refused.value = [...checked.value.unknown, ...(e.refused ?? [])].slice(0, 50)
    if (source.value !== lfSettings.value.source) setLfSettings({ source: source.value, auto: false })
  }
})
onUnmounted(() => { off.abort() })
Host.sendEvent({ name: 'CLIENT->MAIN::loot-filter', payload: { requestId: reqId, op: 'list' } })

function make (f: string) {
  busy.value = true
  error.value = ''
  written.value = ''
  refused.value = []
  source.value = f
  reqId += 1
  Host.sendEvent({ name: 'CLIENT->MAIN::loot-filter', payload: { requestId: reqId, op: 'make', source: f, wants: checked.value.wants, edits: lfEdits.value } })
}
</script>
