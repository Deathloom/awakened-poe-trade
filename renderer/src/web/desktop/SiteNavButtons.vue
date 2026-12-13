<template>
  <button class="px-2 rounded hover:bg-gray-700 disabled:opacity-40" :disabled="!canBack" title="Back" aria-label="Back" @click="view?.goBack()"><i class="fas fa-arrow-left" /></button>
  <button class="px-2 rounded hover:bg-gray-700 disabled:opacity-40" :disabled="!canForward" title="Forward" aria-label="Forward" @click="view?.goForward()"><i class="fas fa-arrow-right" /></button>
  <button class="px-2 rounded hover:bg-gray-700" title="Reload" aria-label="Reload" @click="view?.reload()"><i class="fas fa-redo" /></button>
</template>

<script setup lang="ts">
// Deathloom fork (audit 3 Dec): back / forward / reload of the embedded-site panels (site-view.ts)
import type { WebviewTag } from './site-view'

defineProps<{
  view: WebviewTag | undefined
  canBack: boolean
  canForward: boolean
}>()
</script>
