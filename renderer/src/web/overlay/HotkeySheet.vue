<template>
  <!-- Deathloom fork (backlog #6): every hotkey, while the sheet key is held over the game -->
  <transition
    enter-active-class="animate__animated animate__fadeIn animate__faster"
    leave-active-class="animate__animated animate__fadeOut animate__faster">
    <div v-if="show" class="hotkey-sheet" role="dialog" aria-label="Hotkeys">
      <div class="hotkey-sheet-box">
        <div class="flex items-baseline mb-2">
          <span class="text-base text-gray-100">Hotkeys</span>
          <span class="ml-auto text-xs text-gray-500">{{ gameLabel }}: let go of {{ sheetKey }} to close</span>
        </div>
        <div v-if="!groups.length" class="text-gray-400">No hotkeys set. Settings → Hotkeys.</div>
        <div class="hotkey-sheet-cols">
          <div v-for="g of groups" :key="g.group" class="hotkey-sheet-group">
            <div class="hotkey-sheet-head">{{ g.group }}</div>
            <div v-for="l of g.lines" :key="l.key + l.what" class="flex gap-x-3 py-0.5">
              <kbd class="hotkey-sheet-key">{{ l.key }}</kbd>
              <span class="text-gray-200">{{ l.what }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig, getConfigForHost } from '@/web/Config'
import { PANEL_NAMES } from '@/web/desktop/panel-names'
import { hotkeySheet } from './hotkey-sheet'

const show = shallowRef(false)
Host.onEvent('MAIN->CLIENT::hotkey-sheet', (e) => { show.value = e.show })

const groups = computed(() => {
  if (!show.value) return []
  return hotkeySheet(getConfigForHost().shortcuts, (p) => (PANEL_NAMES as Record<string, string | undefined>)[p])
})
const sheetKey = computed(() => AppConfig().pob?.hotkeySheetKey ?? '')
const gameLabel = computed(() => AppConfig().game === 'poe2' ? 'PoE2' : 'PoE1')
</script>

<style>
.hotkey-sheet {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  pointer-events: none;
  z-index: 998;
}
.hotkey-sheet-box {
  max-width: min(56rem, 92vw);
  max-height: 86vh; overflow: hidden;
  padding: 0.9rem 1.1rem;
  background: rgb(var(--g-900) / 0.94);
  border: 1px solid rgb(var(--accent) / 0.5);
  border-radius: calc(0.5rem * var(--round, 1));
  box-shadow: 0 10px 40px rgb(0 0 0 / 0.6);
  font-size: 0.875rem;
}
.hotkey-sheet-cols { columns: 2 22rem; column-gap: 2rem; }
.hotkey-sheet-group { break-inside: avoid; margin-bottom: 0.75rem; }
.hotkey-sheet-head { color: rgb(var(--accent)); margin-bottom: 0.15rem; }
.hotkey-sheet-key {
  flex: none; min-width: 9rem;
  font-family: inherit; font-size: 0.8rem;
  color: rgb(var(--g-100));
}
</style>
