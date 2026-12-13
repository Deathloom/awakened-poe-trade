<template>
  <!-- Deathloom fork (map scan, 2 Dec 2026): mods of the hovered map / waystone read
       from the screen (OCR), checked like a copied map. Display only. -->
  <div class="bg-gray-800 text-gray-200 border-gray-900 border-4"
    style="min-width: 20rem; max-width: min(100vw - var(--game-panel), 30rem);">
    <div class="bg-gray-900 py-1 px-4 text-sm text-gray-400">
      <i class="fas fa-eye mr-1" /> <b class="text-gray-300">{{ isPoe2 ? 'Waystone scan' : 'Map scan' }}</b>: read from the screen<template v-if="ocrTime"> in {{ Math.round(ocrTime) }} ms</template>.
      The screen reader can misread a line: check it against the tooltip.
    </div>
    <div v-if="error" class="px-4 py-2 text-orange-300">{{ error }}</div>
    <div v-else-if="!lines.length" class="px-4 py-2">
      No mod lines found. Hover the {{ isPoe2 ? 'waystone' : 'map' }} so its tooltip shows, then press {{ scanKeyText }} again.
      The mods must be on screen (not covered by the overlay).
    </div>
    <template v-else-if="!isPoe2">
      <MapCheck v-if="item" :item="item" :config="config" class="border-0" />
      <div v-else class="px-4 py-2">Could not read these lines as map mods.</div>
    </template>
    <div v-else class="px-4 py-2 flex flex-col gap-1">
      <div v-if="!poe2Ready" class="text-gray-400"><i class="fas fa-spinner fa-spin mr-1" />Loading PoE2 data…</div>
      <template v-else>
        <Poe2WaystoneWarnings :raw-text="poe2Text" />
        <div v-for="(l, i) of matched" :key="i" class="text-sm">
          <span v-if="l.text" style="color: #8888ff;">{{ l.text }}<i v-if="l.fixed" class="fas fa-wrench text-green-400 text-xs ml-1" title="Fixed by you" /></span>
          <span v-else><span class="text-orange-400">Not recognized &mdash;</span> {{ l.read }}</span>
        </div>
        <div class="text-xs text-gray-500">Waystone warnings come from Build → Gear, gems and tree → Notes (mods your build can't run) and your build's stats in Path of Building (PoE2).</div>
      </template>
    </div>
    <ScanLineFixes v-if="lines.length && !error" :lines="matched" :index="activeIndex" :fix-count="fixCount"
      @pick="onPick" @undo="onUndo" @clear="onClear" />
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { parseClipboard, type ParsedItem } from '@/parser'
import { CLIENT_STRINGS as _$, ITEM_BY_REF, STATS_ITERATOR, ensurePoe1Data, poe1DataReady } from '@/assets/data'
import { STATS_ITERATOR as POE2_STATS_ITERATOR } from '@/poe2/assets/data'
import { loadPoe2Data } from '@/web/price-check/poe2-data'
import { Host } from '@/web/background/IPC'
import { buildModIndex, matchScannedLines, keepScannedLine, scanItemText, fixKey, type ModIndex, type ScannedLine, type ScanFixes } from './map-scan'
import { loadScanFixes, addScanFix, removeScanFix, clearScanFixes } from './scan-fixes'
import ScanLineFixes from './ScanLineFixes.vue'
import type { MapCheckConfig } from './common'

import MapCheck from './MapCheck.vue'
import Poe2WaystoneWarnings from '@/web/price-check/Poe2WaystoneWarnings.vue'

const props = defineProps<{
  lines: string[]
  error?: string
  ocrTime?: number
  config: MapCheckConfig
}>()

const isPoe2 = computed(() => AppConfig().game === 'poe2')
// the Scan hotkey as set in Settings → Hotkeys (never a fixed key)
const scanKeyText = computed(() => AppConfig().pob?.scanKey || 'the Scan hotkey')

let poe1Index: ModIndex | null = null
let poe2Index: ModIndex | null = null
type StatLike = { fromAreaMods?: unknown, matchers: Array<{ string: string }> }
function areaModTexts (iter: Generator<StatLike>): string[] {
  const out: string[] = []
  for (const stat of iter) {
    if (!stat.fromAreaMods) continue
    for (const m of stat.matchers) out.push(m.string)
  }
  return out
}
// Many map / waystone mods aren't marked as area mods in the data ("Monsters reflect
// #% of Physical Damage", "Monsters are Unaffected by Shock", …): all explicit mods
// come after the area mods, so an area mod still wins a tie.
function explicitModTexts (iter: Generator<StatLike>): string[] {
  const out: string[] = []
  for (const stat of iter) {
    for (const m of stat.matchers) out.push(m.string)
  }
  return out
}

const poe2Ready = shallowRef(false)
const matched = shallowRef<ScannedLine[]>([])

const item = computed<ParsedItem | null>(() => {
  if (isPoe2.value || !matched.value.length) return null
  const base = ITEM_BY_REF('ITEM', 'Map')?.[0]?.name ?? 'Map'
  const text = scanItemText(matched.value, {
    itemClass: _$.ITEM_CLASS,
    rarity: _$.RARITY,
    rare: _$.RARITY_RARE,
    mapBase: base,
    name: 'Map scan',
    modLine: _$.PREFIX_MODIFIER
  })
  return parseClipboard(text).unwrapOr(null)
})

const poe2Text = computed(() => matched.value.map(l => l.text ?? l.read).join('\n'))

// Deathloom fork (error log): lines that matched no mod (or that the map check
// couldn't read) go to the log file with everything read, for bug review
function logMisreads (lines: string[], unrecognized: string[]) {
  const uniq = [...new Set(unrecognized)]
  if (!uniq.length) return
  Host.sendEvent({ name: 'CLIENT->MAIN::scan-misread', payload: { target: 'map-scan', game: isPoe2.value ? 'poe2' : 'poe1', read: lines, unrecognized: uniq } })
}

// Deathloom fork (scan fixes): mods the user picked for misread lines (per game)
const fixes = shallowRef<ScanFixes>({})
const fixCount = computed(() => Object.keys(fixes.value).length)
const activeIndex = shallowRef<ModIndex | null>(null)

function applyMatch (lines: string[], index: ModIndex) {
  activeIndex.value = index
  matched.value = matchScannedLines(lines, index, fixes.value).filter(keepScannedLine)
}

function onPick (read: string, template: string) {
  fixes.value = addScanFix(fixKey(read), template)
  if (activeIndex.value) applyMatch(props.lines, activeIndex.value)
}
function onUndo (read: string) {
  fixes.value = removeScanFix(fixKey(read))
  if (activeIndex.value) applyMatch(props.lines, activeIndex.value)
}
function onClear () {
  fixes.value = clearScanFixes()
  if (activeIndex.value) applyMatch(props.lines, activeIndex.value)
}

watch(() => props.lines, async (lines) => {
  fixes.value = loadScanFixes()
  if (!lines.length) { matched.value = []; return }
  if (!isPoe2.value) {
    // review item 8: the index is built once, so not before the PoE1 data is in
    if (!poe1DataReady()) {
      try { await ensurePoe1Data() } catch { return }
      if (props.lines !== lines) return
    }
    // map mods plus the ones you coloured (the default list has some that aren't marked as map mods)
    poe1Index ??= buildModIndex([
      ...areaModTexts(STATS_ITERATOR('fromAreaMods')),
      ...props.config.selectedStats.map(s => s.matcher),
      ...explicitModTexts(STATS_ITERATOR('"explicit.'))
    ])
    applyMatch(lines, poe1Index)
    logMisreads(lines, [
      ...matched.value.filter(l => !l.text).map(l => l.read),
      ...(item.value?.unknownModifiers.map(m => m.text) ?? [])
    ])
    return
  }
  poe2Ready.value = false
  activeIndex.value = null
  try {
    await loadPoe2Data()
    poe2Index ??= buildModIndex([
      ...areaModTexts(POE2_STATS_ITERATOR('fromAreaMods')),
      ...explicitModTexts(POE2_STATS_ITERATOR('"explicit.'))
    ])
    if (props.lines !== lines) return
    applyMatch(lines, poe2Index)
    logMisreads(lines, matched.value.filter(l => !l.text).map(l => l.read))
  } catch {
    // no PoE2 data: show the lines as read
    matched.value = lines.map(read => ({ read, text: null, score: 0 }))
  }
  poe2Ready.value = true
}, { immediate: true })
</script>
