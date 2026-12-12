<template>
  <Widget :config="{ ...config, anchor }" move-handles="none" :removable="false" :inline-edit="false">
    <!-- Deathloom fork (map scan): mods read from the screen -->
    <MapScan v-if="scan" :lines="scan.lines" :error="scan.error" :ocr-time="scan.ocrTime" :config="config.maps" />
    <template v-else-if="item || mode === 'text'">
      <div class="flex items-center justify-end gap-2 mb-1">
        <!-- Deathloom fork (Ctrl+D next-press hint): the Check key goes back to the price -->
        <CheckNextHint class="min-w-0 flex-1" :kind="hintKind" view="info" />
        <OpenAs :clipboard="clipboard" :item="item" :position="checkPosition"
          :current="mode === 'loot-filter' ? 'loot-filter' : mode === 'text' ? 'info' : (isMapLike ? 'map' : 'price')" />
      </div>
      <CheckTextInfo v-if="mode === 'text'" :clipboard="clipboard" :kind="textKind" />
      <LootFilterRule v-else-if="mode === 'loot-filter' && item" :item="item" />
      <MapCheck v-else-if="isMapLike && item"
        :item="item" :config="config.maps" />
      <ItemInfo v-else-if="item"
        :item="item" />
    </template>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from '../overlay/interfaces'
import type { ItemCheckWidget } from './widget.js'

export default {
  widget: {
    type: 'item-check',
    instances: 'single',
    initInstance: (): ItemCheckWidget => {
      return {
        wmId: 0,
        wmType: 'item-check',
        wmTitle: '',
        wmWants: 'hide',
        wmZorder: 'exclusive',
        wmFlags: ['hide-on-blur', 'menu::skip'],
        hotkey: null,
        wikiKey: null,
        poedbKey: null,
        craftOfExileKey: null,
        stashSearchKey: null,
        maps: {
          profile: 1,
          showNewStats: false,
          selectedStats: [
            { matcher: 'Players have #% to all maximum Resistances', decision: 'w--' },
            { matcher: 'Monsters reflect #% of Physical Damage', decision: 'd--' },
            { matcher: 'Monsters reflect #% of Elemental Damage', decision: 'd--' },
            { matcher: 'Area contains two Unique Bosses', decision: 'g--' }
          ]
        }
      }
    }
  } satisfies WidgetSpec
}
</script>

<script setup lang="ts">
import { computed, inject, ref, shallowRef } from 'vue'
import { MainProcess } from '@/web/background/IPC'
import { ItemCategory, ItemRarity, parseClipboard, ParsedItem } from '@/parser'
import { registerActions } from './hotkeyable-actions'
import type { WidgetManager } from '../overlay/interfaces'

import Widget from '../overlay/Widget.vue'
import MapCheck from '../map-check/MapCheck.vue'
import ItemInfo from './ItemInfo.vue'
import LootFilterRule from './LootFilterRule.vue'
import MapScan from '../map-check/MapScan.vue'
import OpenAs from './OpenAs.vue'
import CheckTextInfo from './CheckTextInfo.vue'
import CheckNextHint from './CheckNextHint.vue'
import { AppConfig } from '@/web/Config'
import { toggleKind, type ToggleKind } from '@ipc/check-route'

const props = defineProps<{
  config: ItemCheckWidget
}>()

const wm = inject<WidgetManager>('wm')!

const checkPosition = ref({ x: 1, y: 1 })
const item = ref<ParsedItem | null>(null)
const clipboard = ref('')
// Deathloom fork (W8): the loot filter hotkey shows the loot filter editor instead
const mode = ref<'info' | 'loot-filter' | 'text'>('info')
// Deathloom fork (Check key toggle): PoE2 waystones and essences show their copied text
const textKind = ref<ToggleKind | null>(null)

registerActions()

MainProcess.onEvent('MAIN->CLIENT::item-text', (e) => {
  if (e.target !== 'item-check' && e.target !== 'loot-filter') return

  scan.value = null
  mode.value = e.target === 'loot-filter' ? 'loot-filter' : 'info'
  checkPosition.value = e.position
  clipboard.value = e.clipboard
  const poe2 = AppConfig().game === 'poe2'
  item.value = parseClipboard(e.clipboard).unwrapOr(null)
  textKind.value = null
  if (e.target === 'item-check') {
    const it = item.value
    const kind = toggleKind(poe2 ? 'poe2' : 'poe1', e.clipboard, it && { category: it.category, rarity: it.rarity, refName: it.info.refName })
    if (kind === 'waystone' || kind === 'essence') {
      mode.value = 'text'
      textKind.value = kind
    }
  }
  if (item.value || mode.value === 'text') {
    wm.show(props.config.wmId)
  }
})

// Deathloom fork (map scan, 2 Dec 2026): the map scan key reads the hovered map's
// mods from the screen; shown here like the map check
const scan = shallowRef<{ lines: string[], error?: string, ocrTime: number } | null>(null)
MainProcess.onEvent('MAIN->CLIENT::ocr-text', (e) => {
  if (e.target !== 'map-scan') return
  item.value = null
  if (e.position) checkPosition.value = e.position
  scan.value = { lines: e.paragraphs, error: e.message, ocrTime: e.ocrTime }
  wm.show(props.config.wmId)
})

// Deathloom fork (hotkey consolidation): the Check key (held, like the price card)
// sends maps here; moving away without holding the key closes it
MainProcess.onEvent('MAIN->OVERLAY::hide-exclusive-widget', () => {
  wm.hide(props.config.wmId)
})

props.config.wmWants = 'hide'

const anchor = computed(() => {
  const width = wm.size.value.width
  const poePanelWidth = wm.poePanelWidth.value

  const side = checkPosition.value.x > (window.screenX + width / 2)
    ? 'inventory'
    : 'stash'

  return {
    pos: side === 'stash' ? 'cl' : 'cr',
    y: 50,
    x: side === 'stash'
      ? (poePanelWidth / width) * 100
      : ((width - poePanelWidth) / width) * 100
  }
})

// Deathloom fork (Ctrl+D next-press hint): the views the Check key toggles back from
const hintKind = computed<ToggleKind | null>(() => {
  if (mode.value === 'text') return textKind.value
  if (mode.value === 'info' && isMapLike.value && AppConfig().game !== 'poe2') return 'map'
  return null
})

const isMapLike = computed(() => {
  if (!item.value) return false
  const { category, rarity, info: { refName } } = item.value
  return (
    (category === ItemCategory.Map && rarity !== ItemRarity.Unique) ||
    category === ItemCategory.HeistContract ||
    category === ItemCategory.HeistBlueprint ||
    category === ItemCategory.Invitation ||
    category === ItemCategory.Chart ||
    refName === 'Expedition Logbook')
})
</script>
