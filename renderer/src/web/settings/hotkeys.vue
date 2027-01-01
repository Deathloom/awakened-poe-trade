<template>
  <!-- Deathloom fork (UI review 13 Dec 2026): cards for Check and scan, Panel keys, App keys and
       Direct shortcuts; panel names from desktop/panel-names.ts; rows for the other game hidden -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <div class="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-300">
      <i class="fas fa-info-circle mr-1" />{{ t('settings.clear_hotkey') }}
      Keys {{ gameName }} uses by default are marked in orange.
    </div>

    <SettingsCard title="Check and scan" game="both" icon="fa-search-dollar">
      <HotkeysGeneric :hotkeys="hotkeys" :game="config.game" />
      <div class="setting-help mt-0">
        <template v-if="poe2">
          <b>Check</b> reads the hovered item and prices it. On waystones and essences, press it again on the same item to switch
          to the waystone mods or essence info, and again for the price.
        </template>
        <template v-else>
          <b>Check</b> reads the hovered item and prices it. On maps (maps, contracts, blueprints, invitations, charts, logbooks)
          and essences, press it again on the same item to switch to the map mods or essence info, and again for the price.
        </template>
        Each card has an <b>Open as…</b> switch for the price check, map check, loot filter rule, wiki,
        {{ poe2 ? 'poe2db' : 'poedb, Craft of Exile' }} and find similar in stash, so those need no key.
        <b>Scan</b> reads the screen (Windows): the hovered {{ poe2 ? 'waystone' : 'map' }}'s mods, or else the essence monster's essences.
      </div>
    </SettingsCard>

    <!-- 1 Jan 2027 (H9, E8): controller keys for Xbox and PlayStation pads -->
    <SettingsCard title="Controller" game="both" icon="fa-gamepad">
      <ui-toggle :modelValue="pad.enabled" @update:modelValue="setPad({ enabled: $event })">Controller keys</ui-toggle>
      <div class="setting-help mt-0">
        Off unless you turn it on. Each key is a button you hold plus one you press, so normal play doesn't set it off. It runs the same
        action as the keyboard key above (that key has to be set), while Path of Exile is in front. Works with Xbox and PlayStation
        controllers (and others Windows sees as a standard controller).
      </div>
      <template v-if="pad.enabled">
        <div class="flex items-center gap-x-2">
          <span>Controller</span>
          <select :value="pad.layout" class="rounded bg-gray-800 px-1" aria-label="Controller type" @change="setPad({ layout: ($event.target as HTMLSelectElement).value as ControllerConfig['layout'] })">
            <option value="auto">Find out by itself</option>
            <option value="xbox">Xbox</option>
            <option value="playstation">PlayStation</option>
          </select>
          <span v-if="pad.layout === 'auto'" class="text-gray-500 text-sm">Names below: {{ shownLayout === 'playstation' ? 'PlayStation' : 'Xbox' }}</span>
        </div>
        <div v-for="a of PAD_ACTIONS" :key="a.action" class="flex flex-wrap items-center gap-x-2">
          <span class="w-64 shrink-0">{{ a.label }}</span>
          <template v-if="bindingOf(a.action)">
            <span class="text-gray-400">hold</span>
            <select :value="bindingOf(a.action)!.hold" class="rounded bg-gray-800 px-1" :aria-label="`${a.label}: button to hold`" @change="setBinding(a.action, 'hold', Number(($event.target as HTMLSelectElement).value))">
              <option v-for="i of PAD_BUTTON_LIST" :key="i" :value="i">{{ buttonIcon(i, shownLayout) }} {{ buttonName(i, shownLayout) }}</option>
            </select>
            <span class="text-gray-400">press</span>
            <select :value="bindingOf(a.action)!.press" class="rounded bg-gray-800 px-1" :aria-label="`${a.label}: button to press`" @change="setBinding(a.action, 'press', Number(($event.target as HTMLSelectElement).value))">
              <option v-for="i of PAD_BUTTON_LIST" :key="i" :value="i">{{ buttonIcon(i, shownLayout) }} {{ buttonName(i, shownLayout) }}</option>
            </select>
            <button class="ui-btn ui-btn-quiet" :title="`No controller key for this`" @click="removeBinding(a.action)"><i class="fas fa-times" /></button>
          </template>
          <button v-else class="ui-btn ui-btn-quiet" @click="addBinding(a.action)">Set a controller key</button>
        </div>
        <div class="setting-help">
          Playing with a controller: Check needs the item under the game's cursor, as with the keyboard. Cards and panels over the game
          still need the mouse or Shift+Space to click. A hold and press button that are the same, or used twice, are skipped.
        </div>
      </template>
    </SettingsCard>

    <!-- UI review 13 Dec 2026: "Panels" split into Panel keys and App keys -->
    <SettingsCard title="Panel keys" game="both" icon="fa-columns">
      <div class="flex flex-col gap-1">
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ PANEL_NAMES.gear }}</span>
          <hotkey-input :game="config.game" v-model="pob.gearPanelKey" class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ PANEL_NAMES.guide }}</span>
          <hotkey-input :game="config.game" v-model="pob.guideKey" class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ PANEL_NAMES.trades }}</span>
          <hotkey-input :game="config.game" v-model="pob.tradesKey" class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ PANEL_NAMES.search }} <span class="text-gray-500 text-sm">(optional)</span></span>
          <hotkey-input :game="config.game" :modelValue="pob.marketSearchKey ?? null" class="w-48" @update:modelValue="v => { pob.marketSearchKey = v }" />
        </div>
        <div v-for="p of extraPanels" :key="p.panel" class="flex items-center gap-x-2">
          <span class="flex-1 flex items-center gap-1">{{ p.label }} <span class="text-gray-500 text-sm">(optional)</span>
            <GameTag v-if="POE1_ONLY_PANELS.has(p.panel)" game="poe1" /></span>
          <hotkey-input :game="config.game" :modelValue="pob.panelKeys?.[p.panel] ?? null" class="w-48" @update:modelValue="v => setPanelKey(p.panel, v)" />
        </div>
      </div>
      <div class="setting-help mt-0">
        Each key shows or hides its panel. A panel pinned over the game (Settings → Panels and layouts) shows over
        the game without opening the overlay. Defaults: Ctrl+G, Ctrl+H, Ctrl+B. The other panels have no key until you set one
        (pick keys the game doesn't use).
      </div>
    </SettingsCard>

    <SettingsCard title="App keys" game="both" icon="fa-keyboard">
      <div class="flex flex-col gap-1">
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Open or close the overlay (its menu and widgets take your clicks) <span class="text-red-500">*</span></span>
          <hotkey-input :game="config.game" v-model="overlayKey" required class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Open Path of Building</span>
          <hotkey-input :game="config.game" v-model="pob.openPobKey" class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Jump to anything: type to open any tab, tool or setting</span>
          <hotkey-input :game="config.game" :modelValue="paletteKey" class="w-48" @update:modelValue="v => { pob.paletteKey = v }" />
        </div>
        <div v-if="paletteClash" class="text-yellow-500 text-sm">
          {{ paletteKey }} is also set for another key; that one keeps it and Jump to anything only works in the Orbhoarder window. Pick another key for one of them.
        </div>
        <!-- backlog #6: hold a key over the game for a card of every hotkey -->
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Hold to show all hotkeys over the game <span class="text-gray-500 text-sm">(optional; let go to close)</span></span>
          <select class="w-48 p-1 rounded bg-gray-800 border border-gray-700" :value="pob.hotkeySheetKey ?? ''" @change="pob.hotkeySheetKey = ($event.target as HTMLSelectElement).value || null">
            <option value="">Off</option>
            <option v-for="k of sheetKeys" :key="k" :value="k">{{ k === 'Backquote' ? '` (Backquote)' : k }}</option>
          </select>
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Tree over the game: your build's passives over the game's passive tree <span class="text-gray-500 text-sm">(optional)</span></span>
          <hotkey-input :game="config.game" :modelValue="pob.treeOverlayKey ?? null" class="w-48" @update:modelValue="v => { pob.treeOverlayKey = v }" />
        </div>
        <!-- 22 Dec ideas #38 -->
        <div class="flex items-center gap-x-2">
          <span class="flex-1 flex items-center gap-1">Hide all cards over the game <span class="text-gray-500 text-sm">(optional; press again to bring them back. New cards stay hidden too until you do)</span> <GameTag game="both" /></span>
          <hotkey-input :game="config.game" :modelValue="pob.hideCardsKey ?? null" class="w-48" @update:modelValue="v => { pob.hideCardsKey = v }" />
        </div>
        <div v-if="poe2" class="flex items-center gap-x-2">
          <span class="flex-1 flex items-center gap-1">Conquerors card over the game: your faction, army, next buildings and what to do <span class="text-gray-500 text-sm">(optional; press it when you open your stronghold, again for the second page, a third time to hide it)</span> <GameTag game="poe2" /></span>
          <hotkey-input :game="config.game" :modelValue="pob.conquerorsCardKey ?? null" class="w-48" @update:modelValue="v => { pob.conquerorsCardKey = v }" />
        </div>
        <div v-if="poe2" class="flex items-center gap-x-2">
          <span class="flex-1 flex items-center gap-1">Conquerors card: mark the next building as built <span class="text-gray-500 text-sm">(optional; shows the card if it's hidden)</span> <GameTag game="poe2" /></span>
          <hotkey-input :game="config.game" :modelValue="pob.conquerorsBuiltKey ?? null" class="w-48" @update:modelValue="v => { pob.conquerorsBuiltKey = v }" />
        </div>
        <div v-if="!poe2" class="flex items-center gap-x-2">
          <span class="flex-1 flex items-center gap-1">{{ t('settings.delve_grid') }} <span class="text-gray-500 text-sm">(optional)</span> <GameTag game="poe1" /></span>
          <hotkey-input :game="config.game" v-model="delveGrid.toggleKey" class="w-48" />
        </div>
      </div>
      <div class="setting-help mt-0">
        Defaults: Shift+Space for the overlay, Ctrl+P opens Path of Building, Ctrl+K jumps to anything (in the window and over the game).
        Chat command keys are with their commands in <button class="text-blue-400 hover:underline" @click="openPage('chat')">Chat commands</button>.
        <!-- review 12 Dec 2026: the saved search strings keep their keys where the strings are -->
        Saved stash and vendor search strings and their keys are in Build panel → Notes → Search strings.
      </div>
    </SettingsCard>

    <!-- Deathloom fork (hotkey consolidation): one key per job, all optional; open when one is set -->
    <details class="rounded bg-gray-900 p-2" :open="directOpen">
      <summary class="cursor-pointer font-medium">Direct shortcuts <span class="text-gray-500 text-sm font-normal">(optional: each skips the Open as… switch)</span> <GameTag game="both" /></summary>
      <div class="flex flex-col gap-1 mt-3">
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ poe2 ? 'Item info' : 'Map check or item info (focused)' }}</span>
          <hotkey-input :game="config.game" v-model="itemCheck.hotkey" class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Loot filter: which rule catches the hovered item (hide or re-tier it)</span>
          <hotkey-input :game="config.game" :modelValue="pob.lootFilterKey ?? null" class="w-48" @update:modelValue="v => { pob.lootFilterKey = v }" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">Add the hovered item to the value bag (running list with a total)</span>
          <hotkey-input :game="config.game" :modelValue="pob.valueBagKey ?? null" class="w-48" @update:modelValue="v => { pob.valueBagKey = v }" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ poe2 ? 'Open the item on the PoE2 wiki (poe2wiki.net)' : 'Open the item on the PoE wiki (poewiki.net)' }}</span>
          <hotkey-input :game="config.game" v-model="itemCheck.wikiKey" class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ poe2 ? 'Open the item on poe2db' : 'Open the item on poedb' }}</span>
          <hotkey-input :game="config.game" v-model="itemCheck.poedbKey" class="w-48" />
        </div>
        <div v-if="!poe2" class="flex items-center gap-x-2">
          <span class="flex-1 flex items-center gap-1">{{ t('item.open_on_craftofexile') }} <GameTag game="poe1" /></span>
          <hotkey-input :game="config.game" v-model="itemCheck.craftOfExileKey" class="w-48" />
        </div>
        <div class="flex items-center gap-x-2">
          <span class="flex-1">{{ t('item.find_in_stash') }}</span>
          <hotkey-input :game="config.game" v-model="itemCheck.stashSearchKey" class="w-48" />
        </div>
        <div class="setting-help mt-0">Keys you set before the Check key came in are kept here and still work.</div>
      </div>
    </details>

    <SettingsCard title="Stash" game="both" icon="fa-archive">
      <div class="flex">
        <label class="flex-1">{{ t('settings.stash_scroll') }}</label>
        <div class="flex gap-x-4">
          <ui-radio v-model="stashScroll" :value="true" class="font-poe">Ctrl + mouse wheel</ui-radio>
          <ui-radio v-model="stashScroll" :value="false">{{ t('Disabled') }}</ui-radio>
        </div>
      </div>
    </SettingsCard>
  </div>
</template>

<script lang="ts">
export default {
  name: 'settings.hotkeys'
}
</script>

<script setup lang="ts">
import { cleanController, layoutOf, buttonName, buttonIcon, PAD_ACTIONS, PAD_BUTTONS, DEFAULT_CONTROLLER, type ControllerConfig, type PadAction, type PadLayout } from '@ipc/gamepad'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { configProp, configModelValue, _configModelValue, findWidget } from './utils'
import { PriceCheckWidget, DelveGridWidget } from '@/web/overlay/interfaces'
import { ItemCheckWidget } from '../item-check/widget.js'

import UiToggle from '@/web/ui/UiToggle.vue'
import UiRadio from '@/web/ui/UiRadio.vue'
import GameTag from '@/web/ui/GameTag.vue'
import HotkeyInput from './HotkeyInput.vue'
import SettingsCard from './SettingsCard.vue'
import { PANEL_NAMES } from '@/web/desktop/panel-names'
import { settingsPageRequest } from '../help/help-nav'
import { HOTKEY_EXTRA_PANELS } from '@/web/desktop/panel-defs'
import type { HudPanel } from '@ipc/types'
import { POE1_ONLY_PANELS } from '@ipc/game'
import { usePobConfig } from './pob-config'
import { SHEET_KEYS } from '@/web/overlay/hotkey-sheet'
import { DEFAULT_PALETTE_KEY, hotkeyClash } from '../palette/palette-index'
import HotkeysGeneric, { HotkeySchema } from '../settings/HotkeysGeneric.vue'

const props = defineProps(configProp())
// 1 Jan 2027 (H9): controller keys
const pad = computed(() => cleanController(props.config.controller))
const PAD_BUTTON_LIST = Array.from({ length: PAD_BUTTONS }, (_, i) => i)
const connectedPad = ref('')
function readPad () { connectedPad.value = (navigator.getGamepads?.() ?? []).find(p => p?.connected)?.id ?? '' }
readPad()
const shownLayout = computed<PadLayout>(() => layoutOf(connectedPad.value, pad.value.layout))
function setPad (patch: Partial<ControllerConfig>) { props.config.controller = cleanController({ ...pad.value, ...patch }); readPad() }
const bindingOf = (a: PadAction) => pad.value.bindings.find(b => b.action === a)
function setBinding (a: PadAction, key: 'hold' | 'press', v: number) {
  setPad({ bindings: pad.value.bindings.map(b => b.action === a ? { ...b, [key]: v } : b) })
}
function addBinding (a: PadAction) {
  const def = DEFAULT_CONTROLLER.bindings.find(b => b.action === a)!
  setPad({ bindings: [...pad.value.bindings, { ...def }] })
}
function removeBinding (a: PadAction) { setPad({ bindings: pad.value.bindings.filter(b => b.action !== a) }) }

const hotkeys = computed<HotkeySchema[]>(() => {
  const priceCheckWidget = findWidget<PriceCheckWidget>('price-check', props.config)!
  return [{
    translationKey: 'price_check.name',
    label: poe2.value ? 'Check (hovered item: price card, or the waystone check)' : 'Check (hovered item: price card, or the map check for maps)',
    config: {
      modKey: _configModelValue(priceCheckWidget, 'hotkeyHold'),
      nonModKey: _configModelValue(priceCheckWidget, 'hotkey')
    }
  }, {
    translationKey: 'price_check.hotkey_locked',
    label: 'Check, focused (full window)',
    config: _configModelValue(priceCheckWidget, 'hotkeyLocked')
  }, {
    translationKey: 'settings.scan',
    label: poe2.value ? 'Scan (Windows): waystone mods, else essences' : 'Scan (Windows): map mods, else essences',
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
  return [ic.hotkey, ic.wikiKey, ic.poedbKey, ic.craftOfExileKey, ic.stashSearchKey, p.lootFilterKey, p.valueBagKey].some(Boolean)
})
function setPanelKey (panel: HudPanel, key: string | null) {
  pob.value.panelKeys = { ...pob.value.panelKeys, [panel]: key }
}

const stashScroll = configModelValue(() => props.config, 'stashScroll')
const overlayKey = configModelValue(() => props.config, 'overlayKey')
const gameName = computed(() => poe2.value ? 'Path of Exile 2' : 'Path of Exile')
function openPage (id: string) { settingsPageRequest.value = id }

const { t } = useI18n()
</script>
