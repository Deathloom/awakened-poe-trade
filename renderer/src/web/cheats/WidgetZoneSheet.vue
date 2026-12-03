<template>
  <!-- Deathloom fork (N2): the matching cheat sheet as a card over the game while you're
       in Delve, Heist, the Temple, the Lab or the Sanctum (PoE2: the ascendancy trials).
       Read only and click-through while you play; Shift+Space to move or hide it. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false">
    <div v-if="sheet" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 20rem; max-height: 70vh;">
      <div class="text-gray-100 font-semibold mb-1"><i class="fas fa-book mr-1 text-gray-500" />{{ sheet.label }}</div>
      <div v-for="sec of sheet.sections" :key="sec.title" class="mb-1">
        <div class="text-gray-200">{{ sec.title }}</div>
        <ul class="list-disc pl-4 text-gray-400">
          <li v-for="l of sec.lines" :key="l">{{ l }}</li>
        </ul>
      </div>
      <div class="text-gray-600">Hide: Shift+Space, then Hide. Off: Cheat sheets, bottom.</div>
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from '../overlay/interfaces'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: {
    type: 'zone-sheet',
    instances: 'single',
    initInstance: (): WidgetT & { anchor: Anchor } => ({
      wmId: 0,
      wmType: 'zone-sheet',
      wmTitle: '{icon=fa-book}',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['menu::skip'],
      anchor: { pos: 'tr', x: 98, y: 18 }
    })
  } satisfies WidgetSpec
}
</script>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { parseLogLine } from '@/web/companion/game-log'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'
import { SHEETS } from './sheets'
import { POE2_SHEETS } from './sheets-poe2'
import { nextZoneSheet, zoneCardOn, previewSheet, PREVIEW_KEY, PREVIEW_EVENT, ZONE_CARD_ON_KEY, type ZoneSheetState } from './zone-sheet'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const wm = inject<WidgetManager>('wm')!

const game = computed(() => AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
const state = ref<ZoneSheetState>({ sheet: null, dismissed: false })
// a Preview shows the card even with the switch off (until the next zone change)
const preview = ref(false)
const sheet = computed(() => {
  const id = state.value.sheet
  return id ? (game.value === 'poe2' ? POE2_SHEETS : SHEETS).find(s => s.id === id) ?? null : null
})

// what this card last asked for ('show' / 'hide')
let applied: 'show' | 'hide' = 'hide'
function apply () {
  const want = sheet.value && !state.value.dismissed && (preview.value || zoneCardOn()) ? 'show' : 'hide'
  applied = want
  // on top of other cards (no wm.show: that would close an open price check)
  if (want === 'show' && props.config.wmWants !== 'show') wm.bringToTop(props.config.wmId)
  props.config.wmWants = want
}
// shown at the last start: wait for a zone change
props.config.wmWants = 'hide'

watch([() => props.config, () => props.config.wmWants], ([config, wants], [oldConfig]) => {
  // settings saved in another window replace the whole config (with this card
  // hidden): keep showing it. Fix for N2 cards vanishing for the rest of the visit.
  if (config !== oldConfig) {
    if (config.wmWants !== applied) config.wmWants = applied
    return
  }
  // Hide (Shift+Space) = done with it for this visit
  if (wants === 'hide' && applied === 'show') {
    applied = 'hide'
    if (state.value.sheet) state.value = { ...state.value, dismissed: true }
  }
})
watch(game, () => { state.value = { sheet: null, dismissed: false }; preview.value = false; apply() })

const sub = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  const before = state.value
  let s = before
  for (const line of e.lines) {
    const ev = parseLogLine(line, AppConfig().language, game.value)
    if (ev?.type === 'area') s = nextZoneSheet(s, { type: 'area', code: ev.code }, game.value)
    else if (ev?.type === 'zone') s = nextZoneSheet(s, { type: 'zone', name: ev.name }, game.value)
  }
  if (s === before) return
  if (s.sheet !== before.sheet) preview.value = false
  state.value = s
  apply()
})

function showPreview (raw: string | null | undefined) {
  const id = previewSheet(raw)
  if (!id || !(game.value === 'poe2' ? POE2_SHEETS : SHEETS).some(s => s.id === id)) return
  preview.value = true
  state.value = { sheet: id, dismissed: false }
  apply()
}
function onStorage (e: StorageEvent) {
  if (e.key === PREVIEW_KEY) showPreview(e.newValue)
  // switch turned off / on in the Orbhoarder window
  else if (e.key === ZONE_CARD_ON_KEY) apply()
}
function onPreview (e: Event) { showPreview((e as CustomEvent<string>).detail) }
window.addEventListener('storage', onStorage)
window.addEventListener(PREVIEW_EVENT, onPreview)
onUnmounted(() => {
  sub.abort()
  window.removeEventListener('storage', onStorage)
  window.removeEventListener(PREVIEW_EVENT, onPreview)
})
</script>
