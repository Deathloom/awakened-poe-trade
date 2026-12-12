<template>
  <div class="max-w-2xl p-2">
    <div class="mb-2 bg-gray-700 rounded px-2 py-1 leading-none">
      <i class="fas fa-info-circle"></i> {{ t('settings.clear_hotkey') }}
    </div>
    <div class="flex flex-col gap-4 mb-8">
      <HotkeysGeneric :hotkeys="hotkeys" />
    </div>
    <div class="text-gray-500 text-sm -mt-6 mb-8">
      <b>Check</b> reads the hovered item and prices it. On maps (PoE1 maps, contracts, blueprints, invitations, charts,
      logbooks), waystones and essences, press it again on the same item to switch to the map mods / essence info, and again for the price. Each card has an <b>Open as…</b> switch for the
      price check, map check, loot filter rule, friends' board post, wiki, poedb<template v-if="!poe2">, Craft of Exile</template>
      and find similar in stash, so those need no key.
      <b>Scan</b> reads the screen (Windows): the hovered map / waystone's mods, or else the essence monster's essences.
    </div>
    <!-- Deathloom fork: panel and Path of Building hotkeys -->
    <div class="mb-8">
      <div class="mb-2">Panels</div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Build gear panel</span>
        <hotkey-input v-model="pob.gearPanelKey" class="w-48" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Campaign guide</span>
        <hotkey-input v-model="pob.guideKey" class="w-48" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Trade companion</span>
        <hotkey-input v-model="pob.tradesKey" class="w-48" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Open Path of Building</span>
        <hotkey-input v-model="pob.openPobKey" class="w-48" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Jump to anything: type to open any tab, tool or setting</span>
        <hotkey-input :modelValue="paletteKey" class="w-48" @update:modelValue="v => { pob.paletteKey = v }" />
      </div>
      <!-- backlog #6: hold a key over the game for a card of every hotkey -->
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Hold to show all hotkeys over the game <span class="text-gray-500 text-sm">(optional; hold it, let go to close)</span></span>
        <select class="w-48 p-1 rounded bg-gray-900 border border-gray-700" :value="pob.hotkeySheetKey ?? ''" @change="pob.hotkeySheetKey = ($event.target as HTMLSelectElement).value || null">
          <option value="">Off</option>
          <option v-for="k of sheetKeys" :key="k" :value="k">{{ k === 'Backquote' ? '` (Backquote)' : k }}</option>
        </select>
      </div>
      <div v-if="paletteClash" class="text-yellow-500 text-sm mb-1 -mt-0.5">
        {{ paletteKey }} is also set for another hotkey above; that one keeps it and Jump to anything only works in the Orbhoarder window. Pick another key for one of them.
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Market search <span class="text-gray-500 text-sm">(optional)</span></span>
        <hotkey-input :modelValue="pob.marketSearchKey ?? null" class="w-48" @update:modelValue="v => { pob.marketSearchKey = v }" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Friends' trade board <span class="text-gray-500 text-sm">(optional)</span></span>
        <hotkey-input :modelValue="pob.boardKey ?? null" class="w-48" @update:modelValue="v => { pob.boardKey = v }" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Tree over the game: your build's passives over the game's passive tree <span class="text-gray-500 text-sm">(optional)</span></span>
        <hotkey-input :modelValue="pob.treeOverlayKey ?? null" class="w-48" @update:modelValue="v => { pob.treeOverlayKey = v }" />
      </div>
      <div v-for="p of extraPanels" :key="p.panel" class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">{{ p.label }} <span class="text-gray-500 text-sm">(optional)</span></span>
        <hotkey-input :modelValue="pob.panelKeys?.[p.panel] ?? null" class="w-48" @update:modelValue="v => setPanelKey(p.panel, v)" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">{{ t('settings.delve_grid') }} <span class="text-gray-500 text-sm">(optional)</span></span>
        <hotkey-input v-model="delveGrid.toggleKey" class="w-48" />
      </div>
      <div class="text-gray-500 text-sm mb-1">
        Each hotkey shows or hides its panel. A panel pinned over the game (Settings → Panels) toggles over
        the game without opening the overlay. Defaults: Ctrl+G, Ctrl+H, Ctrl+B; Ctrl+P opens Path of Building; Ctrl+K jumps to anything (in the window and over the game). Keys the game uses by default are marked in orange.
        The other panels have no hotkey until you set one (pick keys the game doesn't use).
      </div>
      <div class="text-gray-500 text-sm">Chat command hotkeys are with their commands in Settings → Chat.</div>
      <!-- review 12 Dec 2026: the saved search strings keep their keys where the strings are -->
      <div class="text-gray-500 text-sm">Saved stash and vendor search strings and their hotkeys are in Build panel → Notes → Search strings.</div>
    </div>
    <!-- Deathloom fork (hotkey consolidation): one key per job, all optional; open when one is set -->
    <details class="mb-8" :open="directOpen">
      <summary class="cursor-pointer mb-2">Direct shortcuts <span class="text-gray-500 text-sm">(optional: each skips the Open as… switch)</span></summary>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">{{ poe2 ? 'Item info' : 'Map check / item info (focused)' }}</span>
        <hotkey-input v-model="itemCheck.hotkey" class="w-48" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Loot filter: which rule catches the hovered item (hide / re-tier it)</span>
        <hotkey-input :modelValue="pob.lootFilterKey ?? null" class="w-48" @update:modelValue="v => { pob.lootFilterKey = v }" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Post hovered item to the friends' trade board</span>
        <hotkey-input :modelValue="pob.boardPostKey ?? null" class="w-48" @update:modelValue="v => { pob.boardPostKey = v }" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">Add hovered item to the value bag (running list with a total)</span>
        <hotkey-input :modelValue="pob.valueBagKey ?? null" class="w-48" @update:modelValue="v => { pob.valueBagKey = v }" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">{{ t('item.open_on_wiki') }}</span>
        <hotkey-input v-model="itemCheck.wikiKey" class="w-48" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">{{ t('item.open_on_poedb') }}</span>
        <hotkey-input v-model="itemCheck.poedbKey" class="w-48" />
      </div>
      <div v-if="!poe2" class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">{{ t('item.open_on_craftofexile') }} <span class="text-gray-500 text-sm">(PoE1)</span></span>
        <hotkey-input v-model="itemCheck.craftOfExileKey" class="w-48" />
      </div>
      <div class="flex items-center gap-x-2 mb-1">
        <span class="flex-1">{{ t('item.find_in_stash') }}</span>
        <hotkey-input v-model="itemCheck.stashSearchKey" class="w-48" />
      </div>
      <div class="text-gray-500 text-sm">Keys you set before the Check key came in are kept here and still work.</div>
    </details>
    <div class="mb-8 flex">
      <label class="flex-1">{{ t('settings.stash_scroll') }}</label>
      <div class="flex gap-x-4">
        <ui-radio v-model="stashScroll" :value="true" class="font-poe">Ctrl + MouseWheel</ui-radio>
        <ui-radio v-model="stashScroll" :value="false">{{ t('Disabled') }}</ui-radio>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'settings.hotkeys'
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { configProp, configModelValue, _configModelValue, findWidget } from './utils'
import { PriceCheckWidget, DelveGridWidget } from '@/web/overlay/interfaces'
import { ItemCheckWidget } from '../item-check/widget.js'

import UiRadio from '@/web/ui/UiRadio.vue'
import HotkeyInput from './HotkeyInput.vue'
import { HOTKEY_EXTRA_PANELS } from '@/web/desktop/panel-defs'
import type { HudPanel } from '@ipc/types'
import { POE1_ONLY_PANELS } from '@ipc/game'
import { usePobConfig } from './pob-config'
import { SHEET_KEYS } from '@/web/overlay/hotkey-sheet'
import { DEFAULT_PALETTE_KEY, hotkeyClash } from '../palette/palette-index'
import HotkeysGeneric, { HotkeySchema } from '../settings/HotkeysGeneric.vue'

const props = defineProps(configProp())

const hotkeys = computed<HotkeySchema[]>(() => {
  const priceCheckWidget = findWidget<PriceCheckWidget>('price-check', props.config)!
  return [{
    translationKey: 'price_check.name',
    label: 'Check (hovered item: price card, or the map check for maps)',
    config: {
      modKey: _configModelValue(priceCheckWidget, 'hotkeyHold'),
      nonModKey: _configModelValue(priceCheckWidget, 'hotkey')
    }
  }, {
    translationKey: 'price_check.hotkey_locked',
    label: 'Check, focused (full window)',
    config: _configModelValue(priceCheckWidget, 'hotkeyLocked')
  }, {
    translationKey: 'settings.overlay',
    config: _configModelValue(props.config, 'overlayKey'),
    required: true
  }, {
    translationKey: 'settings.scan',
    label: 'Scan (Windows): map / waystone mods, else essences',
    config: { get value () { return pob.value.scanKey ?? null }, set value (v: string | null) { pob.value.scanKey = v } }
  }]
})

const pob = usePobConfig(() => props.config)
const itemCheck = computed(() => findWidget<ItemCheckWidget>('item-check', props.config)!)
const delveGrid = computed(() => findWidget<DelveGridWidget>('delve-grid', props.config)!)
const poe2 = computed(() => props.config.game === 'poe2')
// Deathloom fork (4 Dec 2026): Jump to anything (undefined = Ctrl + K)
const paletteKey = computed(() => pob.value.paletteKey === undefined ? DEFAULT_PALETTE_KEY : pob.value.paletteKey)
// a saved key the picker no longer offers (F5 / F9 with no chat command on it) still shows
const sheetKeys = computed(() => {
  const k = pob.value.hotkeySheetKey
  return k && !SHEET_KEYS.includes(k) ? [...SHEET_KEYS, k] : SHEET_KEYS
})
const paletteClash = computed(() => hotkeyClash(props.config, paletteKey.value))
// PoE1-only panels (atlas) have no key row while PoE2 is the active game
const extraPanels = computed(() => HOTKEY_EXTRA_PANELS.filter(p => !(poe2.value && POE1_ONLY_PANELS.has(p.panel))))
// open when any direct shortcut is set, so people who set keys see them
const directOpen = computed(() => {
  const ic = itemCheck.value
  const p = pob.value
  return [ic.hotkey, ic.wikiKey, ic.poedbKey, ic.craftOfExileKey, ic.stashSearchKey, p.lootFilterKey, p.boardPostKey, p.valueBagKey].some(Boolean)
})
function setPanelKey (panel: HudPanel, key: string | null) {
  pob.value.panelKeys = { ...pob.value.panelKeys, [panel]: key }
}

const stashScroll = configModelValue(() => props.config, 'stashScroll')

const { t } = useI18n()
</script>
