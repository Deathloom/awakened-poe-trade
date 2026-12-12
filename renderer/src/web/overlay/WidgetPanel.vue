<template>
  <!-- Deathloom fork: overlay widget for a panel that used to be only in the
       Orbhoarder window (tree map, atlas tree, this session, market overview).
       Same body as the window; one widget type per panel (panel-widgets.ts). -->
  <Widget :config="config" move-handles="corners" :grip="!inHud" :grip-label="def.label" :removable="false" :inline-edit="false">
    <!-- review 12 Dec 2026: the panel body mounts on first show, so hidden panels don't
         download prices or run timers from the overlay's start -->
    <div v-if="!inHud && everShown" class="widget-default-style p-1 flex flex-col" :style="{ width: def.w, height: def.h, maxHeight: '85vh' }">
      <div class="flex-1 min-h-0 flex flex-col rounded" :class="{ 'bg-gray-800': def.boxed }">
        <component :is="def.body" v-bind="def.props" />
      </div>
    </div>
  </Widget>
</template>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import type { HudPanel } from '@ipc/types'
import type { WidgetManager } from './interfaces'
import type { Widget as WidgetT, Anchor } from './widgets'
import Widget from './Widget.vue'
import { inOverlay } from '../desktop/panels'
import { PANEL_BODIES } from './panel-widgets'
import { toggleFromHotkey } from './hotkey-toggle'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const def = computed(() => PANEL_BODIES[props.config.wmType])
const panel = computed(() => def.value.panel as HudPanel)
const wm = inject<WidgetManager>('wm')!
const everShown = ref(false)
watch(() => props.config.wmWants, (w) => { if (w === 'show') everShown.value = true }, { immediate: true })
// pinned in game (HUD window), or set to not show in the overlay (Where panels show)
const inHud = computed(() => Boolean(AppConfig().pob?.hud?.[panel.value]) || !inOverlay(panel.value))
watch(inHud, (off) => {
  wm.setFlag(props.config.wmId, 'menu::skip', off)
  if (off && props.config.wmWants === 'show') wm.hide(props.config.wmId)
}, { immediate: true })
// hotkey (Settings → Panels → Where panels show); pinned ones toggle in the HUD window (main)
const hotkey = Host.onEvent('MAIN->CLIENT::widget-action', (e) => {
  if (e.target !== `panel:${panel.value}` || inHud.value) return
  toggleFromHotkey(wm, props.config.wmId, props.config.wmWants)
})
onUnmounted(() => { hotkey.abort() })
</script>
