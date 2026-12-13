<template>
  <!-- Deathloom fork: PoE2's import box on the Build panel. Same look and place as PoE1's
       BuildImport; the build opens in Path of Building (PoE2), where it is saved. -->
  <div class="px-2 py-1 bg-gray-800 text-sm flex flex-col gap-y-1" @mousedown="wantKeyboard">
    <textarea ref="inputRef" v-model="input" rows="2" spellcheck="false"
      class="bg-gray-900 rounded px-1 text-xs font-mono resize-none"
      placeholder="Paste a PoB code or a link (pobb.in, poe.ninja, pastebin, maxroll, …)"
      @keydown.enter.prevent="importBuild" />
    <div class="flex items-center gap-x-2">
      <button class="ui-btn ui-btn-primary" :disabled="busy || !input.trim()" @click="importBuild">Import</button>
      <button class="ui-btn" :disabled="busy"
        title="A .build file from the game's Build Planner, or the .zip a Mobalytics guide's &quot;Download Build File&quot; gives"
        @click="send('importFile')">Build Planner file…</button>
      <span v-if="busy" class="text-gray-500 truncate">Path of Building (PoE2) is downloading…</span>
      <span v-else-if="st?.error" class="text-red-400 truncate" :title="st.error">{{ st.error }}</span>
      <span v-else-if="st?.message" class="text-green-500 truncate">{{ st.message }}</span>
    </div>
    <div class="text-gray-500 text-xs">PoE2: the build opens in Path of Building (PoE2). Save it there and it shows here.</div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import type { Pob2State } from '@ipc/types'
import { Host } from '@/web/background/IPC'

const props = defineProps<{ hud?: boolean }>()
const inputRef = ref<HTMLTextAreaElement | null>(null)
const input = ref('')
const st = ref<Pob2State | null>(null)
const busy = computed(() => st.value?.state === 'installing' || st.value?.state === 'updating')

// HUD window: take the keyboard while the import box is open (as BuildImport does)
function wantKeyboard () {
  if (props.hud) Host.sendEvent({ name: 'CLIENT->MAIN::hud-typing', payload: { panel: 'gear', on: true } })
}
const listener = Host.onEvent('MAIN->CLIENT::pob2-state', (e) => { st.value = e })
onMounted(() => {
  wantKeyboard()
  nextTick(() => { inputRef.value?.focus() })
  Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'status' } })
})
onUnmounted(() => {
  listener.abort()
  if (props.hud) Host.sendEvent({ name: 'CLIENT->MAIN::hud-typing', payload: { panel: 'gear', on: false } })
})

function send (op: 'importFile') {
  if (busy.value) return
  Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op } })
}
function importBuild () {
  const text = input.value.trim()
  if (!text || busy.value) return
  Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'import', text } })
  input.value = ''
}
</script>
