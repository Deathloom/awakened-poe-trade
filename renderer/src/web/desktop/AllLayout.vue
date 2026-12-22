<template>
  <!-- Deathloom fork: customisable All tab. Columns of stacked panels; drag the
       lines to resize. Edit layout: drag panels by their bar to move them
       (onto a column's edge for a new column), × removes, Add panel adds. -->
  <div class="flex flex-col flex-1 min-h-0">
    <!-- Deathloom fork (Gerhard 17 Nov): the levelling planner loads the plan (PoB)
         the tree map and Build progress step along. Without the Levelling guide
         panel (Mapping layout) it runs hidden so they still have it. -->
    <div v-if="needPlanner" class="hidden"><LazyPobNext /></div>
    <mapping-loadout-prompt />
    <div v-if="editing" class="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 py-1 mx-2 mt-2 rounded bg-blue-900 text-sm shrink-0">
      <i class="fas fa-arrows-alt text-blue-300" />
      <span class="text-blue-100">Drag a panel by its bar to move it. Drop it on the left or right edge of a column for a new column.</span>
      <!-- 100 ideas #82: find a panel by name; Enter adds the first match -->
      <input v-model="panelFind" class="ml-auto w-32 rounded bg-gray-800 px-1 py-0.5" placeholder="Find a panel" aria-label="Find a panel to add" @keydown.enter.prevent="addFirstFound">
      <select class="rounded bg-gray-800 px-1 py-0.5" :value="''" @change="onAdd">
        <option value="" disabled>{{ panelFind.trim() ? `Add panel (${found.length} found)…` : 'Add panel…' }}</option>
        <option v-for="p of found" :key="p.id" :value="p.id">{{ p.label }}</option>
        <option v-if="!addable.length" value="none" disabled>All panels are on the Dashboard</option>
        <option v-else-if="!found.length" value="none" disabled>No panel name has "{{ panelFind.trim() }}"</option>
      </select>
      <!-- 100 ideas #74 -->
      <button class="px-2 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-50" :disabled="!canUndoLayout" title="Undo the last move, add, remove, ready-made layout or reset" @click="undoLayout"><i class="fas fa-undo mr-1" />Undo</button>
      <!-- wave S2: ready-made layouts (per game) -->
      <select class="rounded bg-gray-800 px-1 py-0.5" :value="''" title="Put a ready-made layout in place of this one" @change="onPreset">
        <option value="" disabled>Ready-made layout…</option>
        <option v-for="p of PRESETS" :key="p.id" :value="p.id" :title="p.title">{{ p.label }}</option>
      </select>
      <button class="px-2 rounded bg-gray-700 hover:bg-gray-600" title="Back to the default layout" @click="resetLayout">Reset layout</button>
      <button class="px-3 rounded bg-blue-600 hover:bg-blue-500 text-white" @click="emit('done')">Done</button>
    </div>

    <div ref="rootEl" class="flex flex-1 min-h-0 p-2">
      <template v-for="(c, n) of visCols" :key="colKey(c)">
        <SplitGutter v-if="n > 0" dir="x" reset-label="even out"
          @drag="d => resizeCols(visCols[n - 1], c, d)" @end="saveLayout" @reset="evenCols" />
        <div :ref="el => setColEl(c, el)" class="relative min-w-0 min-h-0 flex flex-col"
          :style="{ flex: `${colGrow(c)} 1 0` }">
          <!-- new column drop zones (edit mode) -->
          <template v-if="editing && dragId">
            <div class="drop-edge left-0" :class="{ 'drop-on': over === `e${c}` }"
              @dragover.prevent="over = `e${c}`" @dragleave="leave(`e${c}`)" @drop.prevent="drop({ newCol: c })" />
            <div class="drop-edge right-0" :class="{ 'drop-on': over === `e${c + 1}` }"
              @dragover.prevent="over = `e${c + 1}`" @dragleave="leave(`e${c + 1}`)" @drop.prevent="drop({ newCol: c + 1 })" />
          </template>
          <template v-for="(r, m) of visItems(c)" :key="cols[c].items[r].id">
            <SplitGutter v-if="m > 0" dir="y" reset-label="even out"
              @drag="d => resizeRows(c, visItems(c)[m - 1], r, d)" @end="saveLayout" @reset="evenRows(c)" />
            <div class="relative min-h-0 flex flex-col lg-panel" :style="{ flex: `${rowGrow(c, r)} 1 0` }">
              <template v-if="editing">
                <div class="flex items-center gap-x-2 px-2 py-0.5 rounded-t bg-gray-700 text-sm cursor-move shrink-0"
                  draggable="true" @dragstart="start($event, cols[c].items[r].id)" @dragend="end">
                  <i class="fas fa-grip-vertical text-gray-400" />
                  <i class="fas" :class="panelDef(cols[c].items[r].id).icon" />
                  <span class="truncate">{{ panelDef(cols[c].items[r].id).label }}</span>
                  <button class="ml-auto text-gray-400 hover:text-red-400" title="Take off the Dashboard (Add panel brings it back)"
                    @click="removePanel(cols[c].items[r].id)"><i class="fas fa-times" /></button>
                </div>
                <div class="relative flex-1 min-h-0 rounded-b border border-dashed border-gray-600 overflow-hidden">
                  <div class="absolute inset-0 z-10 bg-gray-900/60" />
                  <div v-if="!shownBySettings(cols[c].items[r].id)" class="absolute inset-0 z-20 flex items-center justify-center p-2 text-center text-gray-400 text-sm">
                    {{ panelForGame(cols[c].items[r].id, AppConfig().game) ? 'Switched off for the window in Settings → Panels and layouts → Where panels show' : 'PoE1 only: hidden while you play PoE2' }}
                  </div>
                  <!-- drop: top half before, bottom half after -->
                  <div v-if="dragId && dragId !== cols[c].items[r].id" class="absolute inset-x-0 top-0 h-1/2 z-30"
                    :class="{ 'drop-line-top': over === `${c}:${r}` }"
                    @dragover.prevent="over = `${c}:${r}`" @dragleave="leave(`${c}:${r}`)" @drop.prevent="drop({ col: c, index: r })" />
                  <div v-if="dragId && dragId !== cols[c].items[r].id" class="absolute inset-x-0 bottom-0 h-1/2 z-30"
                    :class="{ 'drop-line-bottom': over === `${c}:${r + 1}` }"
                    @dragover.prevent="over = `${c}:${r + 1}`" @dragleave="leave(`${c}:${r + 1}`)" @drop.prevent="drop({ col: c, index: r + 1 })" />
                  <div class="h-full pointer-events-none select-none" :class="wrap(cols[c].items[r].id)"><component :is="body(cols[c].items[r].id)" v-bind="props(cols[c].items[r].id)" /></div>
                </div>
              </template>
              <div v-else class="h-full min-h-0 group" :class="wrap(cols[c].items[r].id)"><component :is="body(cols[c].items[r].id)" v-bind="props(cols[c].items[r].id)" />
                <!-- 22 Dec ideas #36: what this panel is for (hover), click opens the Dashboard's Help -->
                <!-- 22 Dec ideas #37: what you think of this panel (Settings → Tab usage stats lists them) -->
                <div class="absolute bottom-1 right-7 z-20 flex gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button class="w-5 h-5 rounded-full text-xs bg-gray-800/80 hover:text-gray-100" :class="panelVotes[cols[c].items[r].id] === 1 ? 'text-green-400' : 'text-gray-400'"
                    :aria-pressed="panelVotes[cols[c].items[r].id] === 1" :title="`I like the ${panelDef(cols[c].items[r].id).label} panel (kept on this PC, see Settings → Your data → Tab usage stats)`"
                    @click="votePanel(cols[c].items[r].id, 1)"><i class="fas fa-thumbs-up" /></button>
                  <button class="w-5 h-5 rounded-full text-xs bg-gray-800/80 hover:text-gray-100" :class="panelVotes[cols[c].items[r].id] === -1 ? 'text-red-400' : 'text-gray-400'"
                    :aria-pressed="panelVotes[cols[c].items[r].id] === -1" :title="`The ${panelDef(cols[c].items[r].id).label} panel isn't for me (kept on this PC)`"
                    @click="votePanel(cols[c].items[r].id, -1)"><i class="fas fa-thumbs-down" /></button>
                </div>
                <button v-if="panelHelp(cols[c].items[r].id)" class="absolute bottom-1 right-1 z-20 w-5 h-5 rounded-full text-xs text-gray-400 bg-gray-800/80 hover:text-gray-100 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                  :title="panelHelp(cols[c].items[r].id)" :aria-label="`What the ${panelDef(cols[c].items[r].id).label} panel does`"
                  @click="openHelpFor('overview')"><i class="fas fa-question" /></button>
              </div>
            </div>
          </template>
        </div>
      </template>
      <div v-if="!visCols.length" class="m-auto text-gray-500 text-center">
        No panels to show. Use <b>Edit layout</b> → Add panel, or switch panels back on in
        Settings → Panels and layouts → Where panels show.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, type Component } from 'vue'
import SplitGutter from './SplitGutter.vue'
import { findPanels } from './panel-find'
import {
  LazyPobGearBody as PobGearBody,
  LazyLevellingBody as LevellingBody,
  LazyPlaySessionBody as PlaySessionBody,
  LazyCheatSheetsBody as CheatSheetsBody,
  LazyMoneyToolsBody as MoneyToolsBody,
  LazyTradeCompanionBody as TradeCompanionBody,
  LazyMarketHistoryBody as MarketHistoryBody,
  LazyMarketOverview as MarketOverview,
  LazyMarketSearchBody as MarketSearchBody,
  LazyTradeBoardBody as TradeBoardBody,
  LazyBuildProgress as BuildProgress
} from '../ui/LazyBodies'
import { AppConfig } from '@/web/Config'
import { LazyPobTreeMap as PobTreeMap } from '../pob/LazyPobPanels'
import { LazyPobNext } from '../companion/LazyLevelling'
import MappingLoadoutPrompt from './MappingLoadoutPrompt.vue'
import AtlasTreeMap from '../atlas/LazyAtlasTreeMap'
import {
  ALL_PANELS, PRESETS, layout, saveLayout, resetLayout, applyPreset, panelDef, shownBySettings, inLayout, canUndoLayout, undoLayout,
  removePanel, addPanel, movePanel, resize, useSettingsSync, type AllPanelId, type DropTarget, type PresetId
} from './all-layout'
import { panelForGame, needsHiddenPlanner } from './all-panels'
import { panelHelpText, PANEL_HELP } from '../help/help-index'
import { openHelpFor } from '../help/help-nav'
import { panelVotes, votePanel } from '../usage/usage-track'

// wave S2: tools that were only inside a tab, as their own panels (loaded when shown)
const LevelsPanel = defineAsyncComponent(() => import('./LevelsPanel.vue'))
const AlertsPanel = defineAsyncComponent(() => import('./AlertsPanel.vue'))
const BenchRecipes = defineAsyncComponent(() => import('../cheats/BenchRecipes.vue'))
const MapModsBody = defineAsyncComponent(() => import('./MapModsBody.vue'))
const MarketFarming = defineAsyncComponent(() => import('../market-history/MarketFarming.vue'))
const LootSplit = defineAsyncComponent(() => import('../money/LootSplit.vue'))
const BossReadiness = defineAsyncComponent(() => import('../pob/BossReadiness.vue'))
const DivineReroll = defineAsyncComponent(() => import('../craft/DivineReroll.vue'))
const MarketBulk = defineAsyncComponent(() => import('../market-history/MarketBulk.vue'))
const LearnPanel = defineAsyncComponent(() => import('../learn/LearnPanel.vue'))
const LeagueNotesPanel = defineAsyncComponent(() => import('./LeagueNotesPanel.vue'))

const propsIn = defineProps<{ editing: boolean }>()
const emit = defineEmits<{ (e: 'done'): void }>()
useSettingsSync()
// the tree map and Build progress (Q17) follow the levelling planner: keep one running when the guide isn't shown
// (wave S2: and the Lab trials panel, for this tree's ascendancy notables)
// (12 Dec 2026: PoE2's guide panel has no planner, so it runs hidden there too)
const needPlanner = computed(() => needsHiddenPlanner(id => inLayout(id) && (id === 'progress' || shownBySettings(id)), AppConfig().game === 'poe2' ? 'poe2' : 'poe1'))

const BODIES: Record<AllPanelId, Component> = {
  gear: PobGearBody,
  guide: LevellingBody,
  tree: PobTreeMap,
  atlas: AtlasTreeMap,
  trades: TradeCompanionBody,
  market: MarketHistoryBody,
  overview: MarketOverview,
  search: MarketSearchBody,
  session: PlaySessionBody,
  board: TradeBoardBody,
  cheats: CheatSheetsBody,
  money: MoneyToolsBody,
  progress: BuildProgress,
  pace: LevelsPanel,
  lab: LevelsPanel,
  bench: BenchRecipes,
  mods: MapModsBody,
  farm: MarketFarming,
  split: LootSplit,
  boss: BossReadiness,
  alerts: AlertsPanel,
  divine: DivineReroll,
  bulk: MarketBulk,
  learn: LearnPanel,
  notes: LeagueNotesPanel
}
function body (id: AllPanelId) { return BODIES[id] }
// 22 Dec ideas #36: the panel's one-line Help text, as plain text for the hover
function panelHelp (id: AllPanelId): string {
  return panelHelpText(id, AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
}
function props (id: AllPanelId): Record<string, unknown> {
  switch (id) {
    case 'gear': return { active: true, desktop: true }
    case 'tree': return { levelling: true, compact: true }
    case 'atlas': return { compact: true }
    case 'trades': return { fill: true }
    case 'board': return { fill: true }
    case 'market': return { active: true, fill: true }
    case 'pace': return { show: 'pace' }
    case 'lab': return { show: 'lab' }
    default: return {}
  }
}

// scrolling box for the tool panels that are normally a sub-tab's content
const BOXED: ReadonlySet<AllPanelId> = new Set(['bench', 'split', 'boss', 'divine'])
function wrap (id: AllPanelId) {
  if (id === 'tree' || id === 'atlas') return 'flex flex-col rounded bg-gray-800'
  if (BOXED.has(id)) return 'overflow-y-auto rounded bg-gray-800 px-2 py-1 text-sm leading-snug'
  if (id === 'farm' || id === 'bulk' || id === 'mods') return 'overflow-hidden rounded bg-gray-800'
  return ''
}

const cols = computed(() => layout.value.cols)
// in normal mode panels switched off in Settings are left out (and columns
// left empty); in edit mode everything in the layout shows
const visItems = (c: number) => cols.value[c].items.flatMap((it, i) => propsIn.editing || shownBySettings(it.id) ? [i] : [])
const visCols = computed(() => cols.value.flatMap((_, c) => visItems(c).length ? [c] : []))
// flex-grow out of the shown panels only: grow values that add up to less than
// 1 leave the rest of the column empty (PoE1-only panels hidden in PoE2, 11 Dec)
function colGrow (c: number) {
  const sum = visCols.value.reduce((a, k) => a + cols.value[k].w, 0)
  return sum > 0 ? cols.value[c].w / sum : 1
}
function rowGrow (c: number, r: number) {
  const items = cols.value[c].items
  const sum = visItems(c).reduce((a, k) => a + items[k].h, 0)
  return sum > 0 ? items[r].h / sum : 1
}
const colKey = (c: number) => cols.value[c].items.map(it => it.id).join('+')

const rootEl = ref<HTMLElement>()
const colEls = new Map<number, HTMLElement>()
function setColEl (c: number, el: unknown) { if (el) colEls.set(c, el as HTMLElement); else colEls.delete(c) }
function resizeCols (i: number, j: number, d: number) {
  const ws = cols.value.map(c => c.w)
  resize(ws, i, j, d, rootEl.value?.clientWidth ?? 0, visCols.value)
  cols.value.forEach((c, k) => { c.w = ws[k] })
}
function resizeRows (c: number, i: number, j: number, d: number) {
  const items = cols.value[c].items
  const hs = items.map(it => it.h)
  resize(hs, i, j, d, colEls.get(c)?.clientHeight ?? 0, visItems(c))
  items.forEach((it, k) => { it.h = hs[k] })
}

// double-click a line: even sizes for that set (the rest of the layout stays)
function evenCols () {
  const shown = visCols.value
  const total = shown.reduce((a, k) => a + cols.value[k].w, 0)
  for (const k of shown) cols.value[k].w = total / shown.length
  saveLayout()
}
function evenRows (c: number) {
  const items = cols.value[c].items
  const shown = visItems(c)
  const total = shown.reduce((a, k) => a + items[k].h, 0)
  for (const k of shown) items[k].h = total / shown.length
  saveLayout()
}

const addable = computed(() => ALL_PANELS.filter(p => !inLayout(p.id) && panelForGame(p.id, AppConfig().game)))
function onAdd (e: Event) {
  const sel = e.target as HTMLSelectElement
  if (sel.value) { addPanel(sel.value as AllPanelId); panelFind.value = '' }
  sel.value = ''
}
// 100 ideas #82: panels whose name (or what they show) has the typed words
const panelFind = ref('')
const found = computed(() => findPanels(addable.value, panelFind.value, PANEL_HELP))
function addFirstFound () {
  const p = found.value[0]
  if (p && panelFind.value.trim()) { addPanel(p.id); panelFind.value = '' }
}

function onPreset (e: Event) {
  const sel = e.target as HTMLSelectElement
  if (sel.value) applyPreset(sel.value as PresetId)
  sel.value = ''
}

// drag and drop (edit mode)
const dragId = ref<AllPanelId | null>(null)
const over = ref<string | null>(null)
function start (e: DragEvent, id: AllPanelId) {
  dragId.value = id
  e.dataTransfer?.setData('text/plain', id)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}
function end () { dragId.value = null; over.value = null }
function leave (k: string) { if (over.value === k) over.value = null }
function drop (to: DropTarget) {
  if (dragId.value) movePanel(dragId.value, to)
  end()
}
</script>

<style>
.drop-edge { position: absolute; top: 0; bottom: 0; width: 18%; max-width: 3rem; z-index: 40; }
.drop-edge.drop-on { background: rgba(59, 130, 246, 0.35); border: 2px solid #3b82f6; border-radius: 4px; }
.drop-line-top { border-top: 3px solid #3b82f6; }
.drop-line-bottom { border-bottom: 3px solid #3b82f6; }
</style>
