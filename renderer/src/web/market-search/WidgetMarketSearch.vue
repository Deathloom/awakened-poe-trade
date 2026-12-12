<template>
  <!-- Deathloom fork: market search (by name, no price check needed) -->
  <Widget :config="config" move-handles="corners" grip :removable="false" :inline-edit="false">
    <div class="widget-default-style p-1 flex flex-col" style="height: 32rem; max-height: 80vh;">
      <MarketSearchBody ref="body" />
    </div>
  </Widget>
</template>

<script lang="ts">
import { MARKET_SEARCH_SPEC, type MarketSearchWidget } from '../overlay/widget-specs'

export default {
  widget: MARKET_SEARCH_SPEC
}
</script>

<script setup lang="ts">
import { inject as injectWm, nextTick, onUnmounted, ref, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'
import { useInOverlay } from '../desktop/panels'
import { LazyMarketSearchBody as MarketSearchBody } from '../ui/LazyBodies'
import type MarketSearchBodyT from './MarketSearchBody.vue'
import { toggleFromHotkey } from '../overlay/hotkey-toggle'

const props = defineProps<{ config: MarketSearchWidget }>()
const body = ref<InstanceType<typeof MarketSearchBodyT>>()
watch(() => props.config.wmWants, (w) => {
  if (w === 'show') nextTick(() => body.value?.focus()).catch(() => {})
})
// Where panels show: not in the overlay → hidden and out of the widget menu
const wmPlace = injectWm<WidgetManager>('wm')!
const shown = useInOverlay('search')
watch(shown, (on) => {
  wmPlace.setFlag(props.config.wmId, 'menu::skip', !on)
  if (!on && props.config.wmWants === 'show') wmPlace.hide(props.config.wmId)
}, { immediate: true })
// hotkey (Settings → Hotkeys): toggles it in the overlay (focused, so you can type)
const hotkey = Host.onEvent('MAIN->CLIENT::widget-action', (e) => {
  if (e.target !== 'market-search' || !shown.value) return
  toggleFromHotkey(wmPlace, props.config.wmId, props.config.wmWants)
})
onUnmounted(() => { hotkey.abort() })
</script>
