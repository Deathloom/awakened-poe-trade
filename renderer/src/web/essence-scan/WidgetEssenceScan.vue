<template>
  <!-- Deathloom fork: essence scan. Hover an essence monster, press the hotkey: the
       essences read off the screen, with poe.ninja prices. Read only and click-through;
       Shift+Space to move or hide it. Goes away by itself. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false">
    <div v-if="state" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 21rem; max-height: 60vh;">
      <div class="text-gray-100 font-semibold mb-1">
        <i class="fas fa-gem mr-1 text-purple-300" />Essence scan
      </div>
      <div v-if="state.error === 'platform'" class="text-gray-400">Essence scan reads the screen and only works on Windows.</div>
      <div v-else-if="state.error === 'ocr-files'" class="text-gray-400">
        Screen reading (OCR) could not start. Restart Orbhoarder; if it keeps happening, reinstall it.
      </div>
      <template v-else-if="scan && scan.rows.length">
        <table class="w-full">
          <tr v-for="r of scan.rows" :key="r.name">
            <td class="text-gray-200 pr-1">
              <span v-if="r.count > 1" class="text-gray-400">{{ r.count }}× </span>{{ r.name }}
              <div v-if="r.next" class="text-gray-500">↑ {{ r.next.name }}<template v-if="r.next.price != null">: {{ fmt(r.next.price) }}</template></div>
            </td>
            <td class="text-right align-top whitespace-nowrap" :class="r.price != null ? 'text-gray-100' : 'text-gray-500'">
              {{ r.price != null ? fmt(r.price * r.count) : 'no price' }}
            </td>
          </tr>
        </table>
        <div class="mt-1 border-t border-gray-700 pt-1 flex">
          <span class="flex-1 text-gray-300">Total</span><span class="text-gray-100 font-semibold">{{ fmt(scan.total) }}</span>
        </div>
        <template v-if="scan.upgradedTotal != null">
          <div class="flex text-gray-400">
            <span class="flex-1">All one tier up (best case of a corruption upgrade)</span><span>{{ fmt(scan.upgradedTotal) }}</span>
          </div>
          <div v-if="scan.corruptOnly.length" class="text-gray-500">
            Corruption-only: {{ scan.corruptOnly.slice(0, 4).map(c => `${c.name.replace(/^Deafening /, '')} ${fmt(c.price)}`).join(' · ') }}
          </div>
        </template>
        <div class="text-gray-600 mt-1">Prices: poe.ninja<template v-if="loading"> (loading…)</template>. Read off the screen, so check the names.</div>
      </template>
      <template v-else>
        <div class="text-gray-400">
          <template v-if="loading">Loading prices…</template>
          <template v-else>No essence read. Hover the essence monster so its essences show, then press the hotkey again.</template>
        </div>
        <div v-if="state.lines.length" class="text-gray-600 mt-1 truncate">Read: {{ state.lines.slice(0, 6).join(' | ') }}</div>
      </template>
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from '../overlay/interfaces'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: {
    type: 'essence-scan',
    instances: 'single',
    initInstance: (): WidgetT & { anchor: Anchor } => ({
      wmId: 0,
      wmType: 'essence-scan',
      wmTitle: '{icon=fa-gem}',
      wmWants: 'hide',
      wmZorder: null,
      wmFlags: ['menu::skip'],
      anchor: { pos: 'tr', x: 97, y: 22 }
    })
  } satisfies WidgetSpec
}
</script>

<script setup lang="ts">
import { computed, inject, onUnmounted, shallowRef, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { usePoeninja, displayRounding } from '@/web/background/Prices'
import { matchEssences, essenceScan } from './essence-scan'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const wm = inject<WidgetManager>('wm')!
const ninja = usePoeninja()

const SHOW_MS = 30_000
const state = shallowRef<{ regions: string[][], lines: string[], error?: 'platform' | 'ocr-files' } | null>(null)
let applied: 'show' | 'hide' = 'hide'
let hideTimer: ReturnType<typeof setTimeout> | undefined

const game = () => AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
const unit = computed(() => game() === 'poe2' ? 'ex' : 'c')
const loading = computed(() => ninja.isLoading.value)

function fmt (v: number) {
  return `${displayRounding(v)} ${unit.value}`
}

const scan = computed(() => {
  if (ninja.dbVersion.value < 0 || !state.value || state.value.error) return null
  const essences = ninja.allItems().filter(it => it.category === 'essences' && !it.variant)
  const prices = new Map(essences.map(it => [it.name, it.chaos]))
  const names = [...prices.keys()]
  const found = matchEssences(state.value.regions, names)
  return essenceScan(found, n => prices.get(n), names, game())
})

// Deathloom fork (error log): a scan that read text but found no essence goes to the
// log file with what was read (once per scan)
let loggedFor: object | null = null
watch(scan, (s) => {
  const st = state.value
  if (!s || !st || loggedFor === st || s.rows.length || !st.lines.length) return
  loggedFor = st
  Host.sendEvent({ name: 'CLIENT->MAIN::scan-misread', payload: { target: 'essence-scan', game: game(), read: st.lines, unrecognized: ['(no essence found)'] } })
})

function set (want: 'show' | 'hide') {
  applied = want
  if (want === 'show' && props.config.wmWants !== 'show') wm.bringToTop(props.config.wmId)
  props.config.wmWants = want
}
props.config.wmWants = 'hide'

watch([() => props.config, () => props.config.wmWants], ([config, wants], [oldConfig]) => {
  // settings saved in another window replace the whole config: keep the state
  if (config !== oldConfig) {
    if (config.wmWants !== applied) config.wmWants = applied
    return
  }
  if (wants === 'hide') applied = 'hide'
})

function hide () {
  clearTimeout(hideTimer)
  if (applied === 'show') set('hide')
}

const sub = Host.onEvent('MAIN->CLIENT::ocr-text', (e) => {
  if (e.target !== 'essence-scan') return
  ninja.queuePricesFetch()
  state.value = { regions: e.regions ?? [e.paragraphs], lines: e.paragraphs, error: e.error }
  set('show')
  clearTimeout(hideTimer)
  hideTimer = setTimeout(hide, SHOW_MS)
})

onUnmounted(() => {
  sub.abort()
  clearTimeout(hideTimer)
})
</script>
