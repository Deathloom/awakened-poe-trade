<template>
  <!-- Deathloom fork (B1): build card image for Discord (clipboard or a file) -->
  <span class="relative">
    <button class="ui-btn ui-btn-quiet" :disabled="busy"
      title="Build card: a picture of this build (stats, gear, tree) to paste in Discord"
      @click="make"><i class="fas fa-id-card" :class="{ 'fa-pulse': busy }" /></button>
    <div v-if="url || error" class="absolute right-0 top-full mt-1 z-20 p-2 rounded bg-gray-900 border border-gray-600 shadow w-[26rem]"
      @mousedown.stop @wheel.stop @dblclick.stop>
      <div v-if="error" class="text-red-400">{{ error }}</div>
      <template v-else>
        <img :src="url!" class="w-full rounded border border-gray-700" alt="Build card" />
        <div class="flex items-center gap-2 mt-2">
          <button class="ui-btn" @click="copy"><i class="fas fa-copy" />Copy</button>
          <a class="ui-btn" :href="url!" :download="fileName"><i class="fas fa-download" />Save</a>
          <span v-if="copied" class="text-green-400">Copied: paste it in Discord</span>
          <span class="flex-1" />
          <button class="ui-btn ui-btn-quiet" title="Close" @click="close"><i class="fas fa-times" /></button>
        </div>
      </template>
    </div>
  </span>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import type { PobTreeMapLayout } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { CARD_H, CARD_W, drawBuildCard } from './build-card'

const props = defineProps<{
  // build path relative to the player folder (from pob-builds)
  path: string
  layout: PobTreeMapLayout | null
}>()

const busy = ref(false)
const error = ref('')
const url = ref<string | null>(null)
const copied = ref(false)
let blob: Blob | null = null
let req = 0

const title = computed(() => props.path.replace(/\\/g, '/').split('/').pop()!.replace(/\.xml$/i, ''))
const fileName = computed(() => `${title.value.replace(/[^\w .-]+/g, '_')} card.png`)

const ls = Host.onEvent('MAIN->CLIENT::pob-compare', (e) => {
  if (e.requestId !== req) return
  busy.value = false
  if (!e.ok || !e.a) { error.value = e.error ?? 'Could not read the build'; return }
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W; canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) { error.value = 'Could not draw the card'; return }
  drawBuildCard(ctx, { title: title.value, game: AppConfig().game === 'poe2' ? 'poe2' : 'poe1', build: e.a, layout: props.layout })
  url.value = canvas.toDataURL('image/png')
  canvas.toBlob(b => { blob = b }, 'image/png')
})
onUnmounted(() => { ls.abort() })

function make () {
  error.value = ''; copied.value = false; url.value = null; blob = null
  busy.value = true
  req = ((Date.now() & 0x3ffffff) * 4 + 2) | 0
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-compare', payload: { requestId: req, a: props.path, b: props.path } })
}
async function copy () {
  if (!blob) return
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    copied.value = true
  } catch {
    error.value = 'Could not copy the picture: use Save'
  }
}
function close () { url.value = null; error.value = ''; copied.value = false }
</script>
