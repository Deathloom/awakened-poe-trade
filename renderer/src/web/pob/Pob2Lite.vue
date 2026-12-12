<template>
  <!-- Deathloom fork (B3): PoB lite for PoE2: Orbhoarder's Path of Building (PoE2)
       (fork of the official one), pinned and downloaded by Orbhoarder. Open it, or open a pasted build in it. -->
  <div class="p-2 rounded bg-gray-900">
    <div class="flex items-center gap-2 mb-1">
      <i class="fas fa-hammer" />
      <span>Path of Building (PoE2)</span>
      <span v-if="st" class="text-gray-500 text-sm">{{ st.version ? `v${st.version}` : `v${st.pinned} on first open` }}</span>
      <button class="btn ml-auto" :disabled="busy" @click="open()">{{ busy ? 'Downloading…' : 'Open' }}</button>
    </div>
    <div class="text-gray-500 text-sm mb-2">
      Orbhoarder's own Path of Building for PoE2 (Deathloom/PathOfBuilding-PoE2, based on the official one and kept in step with it). Its window looks like the official PoB for PoE2, not like PoE1's. Downloads once (about 420 MB), the first time you open it
      (also from the tray menu, or the Open Path of Building hotkey while playing PoE2). Your PoE2 builds stay in Documents\Path of Building (PoE2), shared with any PoB for PoE2 you already have.
      Orbhoarder's Build tab, Boss readiness and the price check's build impact use your PoE2 builds from there (save the build in PoB first). Build sharing (Friends → Build sharing) shares them through the same GitHub repos as PoE1, in their own poe2 folder.
    </div>
    <div class="flex gap-1">
      <input v-model.trim="pasted" class="rounded bg-gray-800 px-1 flex-1 min-w-0 font-sans placeholder:text-gray-600 placeholder:italic"
        placeholder="Paste a build link (pobb.in, poe.ninja, maxroll…) or a PoB code" @keydown.enter="importBuild()">
      <button class="btn shrink-0" :disabled="busy || !pasted" @click="importBuild()">Open build</button>
    </div>
    <div class="flex items-center gap-2 mt-1">
      <button class="btn shrink-0" :disabled="busy" title="A .build file from the game's Build Planner, or the .zip a Mobalytics guide's &quot;Download Build File&quot; gives"
        @click="importFile()"><i class="fas fa-file-import mr-1" />Open Build Planner file…</button>
      <span class="text-gray-500 text-sm">.build or Mobalytics .zip: becomes a PoB build (one loadout per file) in your builds' Imported folder</span>
    </div>
    <div class="flex items-center gap-2 mt-1">
      <button class="btn shrink-0" :disabled="busy"
        title="Pick any PoB-PoE2 build file and turn it into Build Planner files. For the build you have picked in Orbhoarder, use the save button next to Build on the Build panel."
        @click="exportFile()"><i class="fas fa-file-export mr-1" />Build file → Build Planner files…</button>
      <span class="text-gray-500 text-sm">A PoB build becomes in-game Build Planner files (one per loadout, or per passive tree) in Documents\My Games\Path of Exile 2\BuildPlanner</span>
    </div>
    <template v-if="busy && st">
      <div class="h-2 rounded bg-gray-700 overflow-hidden my-1">
        <div class="h-full bg-blue-500 transition-all" :style="{ width: pct + '%' }" />
      </div>
      <div class="text-gray-400 text-sm">{{ st.message || `${st.done} of ${st.total} files` }}</div>
    </template>
    <div v-else-if="st?.error" class="text-red-400 text-sm mt-1 break-all">{{ st.error }}</div>
    <div v-else-if="st?.message" class="text-green-500 text-sm mt-1">{{ st.message }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import type { Pob2State } from '@ipc/types'
import { Host } from '@/web/background/IPC'

const st = ref<Pob2State | null>(null)
const pasted = ref('')
const listener = Host.onEvent('MAIN->CLIENT::pob2-state', (e) => { st.value = e })
onUnmounted(() => { listener.abort() })
Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'status' } })

const busy = computed(() => st.value?.state === 'installing' || st.value?.state === 'updating')
const pct = computed(() => {
  const s = st.value
  return s && s.total ? Math.min(100, Math.round(100 * s.done / s.total)) : 0
})

function open () {
  Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'open' } })
}

function importFile () {
  if (busy.value) return
  Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'importFile' } })
}

function exportFile () {
  if (busy.value) return
  Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'exportFile' } })
}

function importBuild () {
  if (!pasted.value || busy.value) return
  Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'import', text: pasted.value } })
  pasted.value = ''
}
</script>
