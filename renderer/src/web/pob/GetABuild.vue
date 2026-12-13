<template>
  <!-- Deathloom fork (app review wave R4, 1 Dec 2026): where to get a build, for the
       active game. Full: Build → Get a build (import box, sites, friends' builds).
       compact: the Build panel's empty state and its import box (sites + buttons). -->
  <div :class="compact ? 'text-xs space-y-1' : 'h-full overflow-y-auto rounded bg-gray-800 p-3 text-sm space-y-3'">
    <template v-if="!compact">
      <StarterPicker />
      <div>
        <div class="text-gray-100 font-semibold mb-1"><i class="fas fa-file-import mr-1 text-gray-500" />Import a build</div>
        <div class="text-gray-400 mb-1">{{ poe2
          ? 'Paste a build link or Path of Building code: it opens in Path of Building (PoE2); save it there and Orbhoarder uses it.'
          : 'Paste a build link or Path of Building code: it is saved in your builds folder and can become your active build.' }}</div>
        <BuildImport v-if="!poe2" class="rounded" @imported="imported = true" />
        <Pob2Import v-else class="rounded" />
        <div v-if="imported" class="text-green-500 mt-1">Imported: see the Gear, gems and tree sub-tab.</div>
      </div>
      <div class="text-gray-100 font-semibold"><i class="fas fa-globe mr-1 text-gray-500" />Build sites ({{ poe2 ? 'PoE2' : 'PoE1' }})</div>
      <div class="text-gray-400 -mt-2">Pick a guide, copy its Path of Building code or pobb.in link, and paste it above. Links open in your browser.</div>
      <div class="grid gap-2" style="grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));">
        <button v-for="s of sites" :key="s.url" class="text-left rounded bg-gray-900 hover:bg-gray-700 px-2 py-1.5" :title="s.url" @click="open(s.url)">
          <div class="text-gray-100"><i class="fas fa-external-link-alt mr-1 text-xs text-gray-500" />{{ s.name }}</div>
          <div class="text-xs text-gray-400">{{ s.what }}</div>
        </button>
      </div>
      <div>
        <div class="text-gray-100 font-semibold mb-1"><i class="fas fa-user-friends mr-1 text-gray-500" />Friends' builds</div>
        <div class="text-gray-400 mb-1">Builds your friends pushed with Build sharing: Pull one and it shows up in your build list.</div>
        <button class="ui-btn" @click="openSharing"><i class="fas fa-cloud mr-1" />Friends → Build sharing</button>
      </div>
    </template>
    <template v-else>
      <div class="text-gray-400">{{ empty ? 'No builds yet. Get one:' : 'Get a build:' }}</div>
      <div class="flex flex-wrap gap-1">
        <button v-if="empty" class="ui-btn" @click="emit('import')"><i class="fas fa-file-import mr-1" />Import a build</button>
        <button v-for="s of sites" :key="s.url" class="ui-btn ui-btn-quiet" :title="s.what" @click="open(s.url)">
          <i class="fas fa-external-link-alt mr-1" />{{ s.name }}</button>
        <button class="ui-btn ui-btn-quiet" title="Builds your friends shared (Orbhoarder window)" @click="openSharing"><i class="fas fa-user-friends mr-1" />Friends' builds</button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import { Host } from '@/web/background/IPC'
import { buildSitesFor } from '../help/build-sites'

// the import boxes only load in the full view
const BuildImport = defineAsyncComponent(() => import('./BuildImport.vue'))
const Pob2Import = defineAsyncComponent(() => import('./Pob2Import.vue'))
const StarterPicker = defineAsyncComponent(() => import('./StarterPicker.vue'))

defineProps<{ compact?: boolean, empty?: boolean }>()
const emit = defineEmits<{ (e: 'import'): void }>()
const poe2 = computed(() => AppConfig().game === 'poe2')
const sites = computed(() => buildSitesFor(AppConfig().game))
const imported = ref(false)

function open (url: string) { window.open(url) }
function openSharing () {
  Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view: 'sharing' } })
}
</script>
