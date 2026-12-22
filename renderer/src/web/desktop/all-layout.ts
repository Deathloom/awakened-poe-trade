// Deathloom fork: customisable Dashboard (was the All tab) in the Orbhoarder window.
// Columns of stacked panels; widths and heights are fractions. Saved per
// player in localStorage (each player has their own install).
import { computed, ref, watch } from 'vue'
import { inWindow } from './panels'
import { AppConfig, type Config } from '@/web/Config'
import type { Game } from '@ipc/game'
import {
  ALL_PANELS, ALL_PANEL_IDS, PRESETS, allPanelDef, panelForGame, presetLayout,
  type AllPanelId, type AllPanelDef, type AllLayout, type LayoutCol, type LayoutItem, type PresetId
} from './all-panels'
import { readWindowKey, windowKey } from '@/web/hud/is-hud'
import { effectiveMode, phaseForArea, addTreeMapOnce, addGearOnce, isOldMappingDefault, type LayoutMode, type LayoutPref, type LayoutSlot } from './layout-phase'
import { PLAY_SESSION_KEY, loadPlaySession } from '../companion/play-session'
import { gameKey } from '../game-storage'
import { pushUndo, popUndo } from './layout-undo'

export { ALL_PANELS, PRESETS, type AllPanelId, type AllPanelDef, type AllLayout, type LayoutCol, type LayoutItem, type PresetId }
const IDS = ALL_PANEL_IDS

export const MAX_COLS = 5
const MIN = 0.06
const KEY = 'deathloom.all-layout.v1'
// Mapping layout (16 Nov 2026), and which one shows
const MAP_KEY = 'deathloom.all-layout.mapping.v1'
const PREF_KEY = 'deathloom.all-layout.pref.v1'
const PHASE_KEY = 'deathloom.all-layout.phase.v1'
// UI review 13 Dec 2026: the Trader layout picked in the top bar (its own slot)
const TRADER_KEY = 'deathloom.all-layout.trader.v1'
const MAP_TREE_KEY = 'deathloom.all-layout.mapping.tree.v1'
const MAP_GEAR_KEY = 'deathloom.all-layout.mapping.gear.v1'
// 11 Dec: new key so layouts moved to the 10 Dec default move on once more;
// v2 (PoE2 1.0): untouched #517 PoE2 Mapping layouts move to the PoE1-shaped one
const MAP_DEC10_KEY = 'deathloom.all-layout.mapping.dec11.v2'

// app review wave S2: ready-made layouts per game (all-panels.ts)
const game = (): Game => (AppConfig() as Config | null)?.game === 'poe2' ? 'poe2' : 'poe1'
export function defaultLayout (): AllLayout { return presetLayout('levelling', game()) }
export function defaultMappingLayout (): AllLayout { return presetLayout('mapping', game()) }
function defaultFor (mode: LayoutSlot): AllLayout { return presetLayout(mode, game()) }
const slotKey = (mode: LayoutSlot) => gk(mode === 'mapping' ? MAP_KEY : mode === 'trader' ? TRADER_KEY : KEY)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function valid (l: any): l is AllLayout {
  if (!l || l.v !== 1 || !Array.isArray(l.cols) || !l.cols.length || l.cols.length > MAX_COLS) return false
  const seen = new Set<string>()
  for (const c of l.cols) {
    if (typeof c?.w !== 'number' || !(c.w > 0) || !Array.isArray(c.items) || !c.items.length) return false
    for (const it of c.items) {
      if (!IDS.has(it?.id) || seen.has(it.id) || typeof it.h !== 'number' || !(it.h > 0)) return false
      seen.add(it.id)
    }
  }
  return true
}

function normalise (l: AllLayout) {
  l.cols = l.cols.filter(c => c.items.length)
  const tw = l.cols.reduce((a, c) => a + c.w, 0) || 1
  for (const c of l.cols) {
    c.w /= tw
    const th = c.items.reduce((a, it) => a + it.h, 0) || 1
    for (const it of c.items) it.h /= th
  }
}

function readStr (key: string): string | null {
  try { return readWindowKey(key) } catch { return null }
}

export const layoutPref = ref<LayoutPref>((['auto', 'levelling', 'mapping', 'trader'] as const).find(p => p === readStr(PREF_KEY)) ?? 'auto')
// 11 Dec 2026: each game keeps its own Levelling and Mapping layouts (PoE1 under
// the old keys, PoE2 under key + '.poe2'), so PoE2 gets its own ready-made
// layout instead of PoE1's with the PoE1-only panels missing.
const gk = (key: string) => game() === 'poe2' ? `${key}.poe2` : key
// the Auto phase is per game too (PoE1 mapping while a PoE2 character levels)
const readPhase = (): LayoutMode => readStr(gk(PHASE_KEY)) === 'mapping' ? 'mapping' : 'levelling'
const phase = ref<LayoutMode>(readPhase())
export const layoutMode = () => effectiveMode(layoutPref.value, phase.value)
const ids = (l: AllLayout) => JSON.stringify(l.cols.map(c => c.items.map(it => it.id)))

// PoE2, nothing saved for it yet: keep a layout the player arranged before (then
// shared by both games); a ready-made one gives way to PoE2's own
function sharedOwnLayout (mode: LayoutMode): AllLayout | null {
  if (game() !== 'poe2') return null
  try {
    const shared = JSON.parse(readWindowKey(mode === 'mapping' ? MAP_KEY : KEY) ?? 'null')
    if (!valid(shared)) return null
    if (ids(shared) === ids(presetLayout(mode, 'poe1')) || ids(shared) === ids(presetLayout(mode, 'poe2'))) return null
    if (mode === 'mapping' && isOldMappingDefault(shared)) return null
    return shared
  } catch { return null }
}

function load (mode: LayoutSlot): AllLayout {
  const key = slotKey(mode)
  const store = (l: AllLayout, flag?: string) => {
    try {
      localStorage.setItem(windowKey(key), JSON.stringify(l))
      if (flag) localStorage.setItem(windowKey(gk(flag)), '1')
    } catch {}
  }
  try {
    let saved = JSON.parse(readWindowKey(key) ?? 'null')
    if (!valid(saved) && mode !== 'trader') {
      saved = sharedOwnLayout(mode)
      if (saved) {
        store(saved)
        // the one-time steps already ran on it (a panel removed since stays removed)
        for (const f of [MAP_TREE_KEY, MAP_GEAR_KEY, MAP_DEC10_KEY]) {
          if (readStr(f) === '1') try { localStorage.setItem(windowKey(gk(f)), '1') } catch {}
        }
      }
    }
    if (valid(saved)) {
      normalise(saved)
      if (mode === 'mapping' && readStr(gk(MAP_TREE_KEY)) !== '1') {
        addTreeMapOnce(saved)
        normalise(saved)
        store(saved, MAP_TREE_KEY)
      }
      if (mode === 'mapping' && readStr(gk(MAP_GEAR_KEY)) !== '1') {
        addGearOnce(saved)
        normalise(saved)
        store(saved, MAP_GEAR_KEY)
      }
      // an untouched old ready-made Mapping layout moves once to the current one
      if (mode === 'mapping' && readStr(gk(MAP_DEC10_KEY)) !== '1') {
        const moved = isOldMappingDefault(saved) ? defaultMappingLayout() : saved
        store(moved, MAP_DEC10_KEY)
        return moved
      }
      return saved
    }
  } catch {}
  return defaultFor(mode)
}

let shownMode: LayoutSlot = layoutMode()
export const layout = ref<AllLayout>(load(shownMode))

export function saveLayout () {
  try { localStorage.setItem(windowKey(slotKey(shownMode)), JSON.stringify(layout.value)) } catch {}
}

// 100 ideas #74: undo the last change made in Edit layout
const undoStack = ref<string[]>([])
export const canUndoLayout = computed(() => undoStack.value.length > 0)
function remember () { undoStack.value = pushUndo(undoStack.value, JSON.stringify(layout.value)) }
export function undoLayout () {
  const r = popUndo(undoStack.value)
  undoStack.value = r.stack
  if (!r.snapshot) return
  try { layout.value = JSON.parse(r.snapshot) as AllLayout } catch { return }
  saveLayout()
}

// game switched (PoE1 ↔ PoE2): that game's Auto phase and layout
watch(game, () => {
  phase.value = readPhase()
  shownMode = layoutMode()
  layout.value = load(shownMode)
  undoStack.value = []
})

// Edit layout → Layout: put a ready-made layout in place of the one shown (the
// Levelling, Mapping or Trader slot, whichever is showing)
export function applyPreset (preset: PresetId) {
  remember()
  layout.value = presetLayout(preset, game())
  saveLayout()
}

export function resetLayout () {
  remember()
  layout.value = defaultFor(shownMode)
  saveLayout()
}

function showMode () {
  const m = layoutMode()
  if (m === shownMode) return
  shownMode = m
  layout.value = load(m)
  undoStack.value = []
}

export function setLayoutPref (p: LayoutPref) {
  layoutPref.value = p
  try { localStorage.setItem(windowKey(PREF_KEY), p) } catch {}
  showMode()
}

function setPhase (p: LayoutMode) {
  if (phase.value === p) return
  phase.value = p
  try { localStorage.setItem(windowKey(gk(PHASE_KEY)), p) } catch {}
  showMode()
}

// Auto: follow the zone the overlay last saw (This session, shared storage)
export function useLayoutPhase () {
  const check = () => {
    const p = phaseForArea(loadPlaySession().here?.code)
    if (p) setPhase(p)
  }
  check()
  const onStorage = (e: StorageEvent) => { if (e.key === gameKey(PLAY_SESSION_KEY)) check() }
  window.addEventListener('storage', onStorage)
  // game switched: follow that game's last zone
  const stop = watch(game, check)
  return () => { window.removeEventListener('storage', onStorage); stop() }
}

export const panelDef = allPanelDef

// switched off for the window in Settings → Panels → Where panels show, or a
// PoE1-only panel while PoE2 is the active game
export function shownBySettings (id: AllPanelId) {
  if (!panelForGame(id, game())) return false
  const k = panelDef(id).settingsKey
  return k ? inWindow(k) : true
}

export function inLayout (id: AllPanelId) {
  return layout.value.cols.some(c => c.items.some(it => it.id === id))
}

function take (l: AllLayout, id: AllPanelId): LayoutItem | undefined {
  for (const c of l.cols) {
    const i = c.items.findIndex(it => it.id === id)
    if (i >= 0) return c.items.splice(i, 1)[0]
  }
}

export function removePanel (id: AllPanelId) {
  remember()
  const l = layout.value
  take(l, id)
  if (!l.cols.some(c => c.items.length)) { resetLayout(); return }
  normalise(l)
  saveLayout()
}

// add to the column with the fewest panels (new panels get an even share)
export function addPanel (id: AllPanelId) {
  const l = layout.value
  if (inLayout(id)) return
  remember()
  const col = l.cols.reduce((a, c) => c.items.length < a.items.length ? c : a, l.cols[0])
  col.items.push({ id, h: 1 / col.items.length })
  normalise(l)
  saveLayout()
}

// target: into column `col` before item index `index`, or a new column at `newCol`
export type DropTarget = { col: number, index: number } | { newCol: number }

export function movePanel (id: AllPanelId, to: DropTarget) {
  const l = layout.value
  // where the target sits once the panel is taken out of its old place
  let fromCol = -1
  let fromIdx = -1
  l.cols.forEach((c, ci) => { const i = c.items.findIndex(it => it.id === id); if (i >= 0) { fromCol = ci; fromIdx = i } })
  if (fromCol < 0) return
  if ('newCol' in to && l.cols.length >= MAX_COLS && l.cols[fromCol].items.length > 1) return
  remember()
  const item = l.cols[fromCol].items.splice(fromIdx, 1)[0]
  if ('newCol' in to) {
    const emptied = !l.cols[fromCol].items.length
    let at = to.newCol
    if (emptied) { l.cols.splice(fromCol, 1); if (fromCol < at) at-- }
    l.cols.splice(at, 0, { w: 1 / (l.cols.length + 1), items: [{ id: item.id, h: 1 }] })
  } else {
    let { col, index } = to
    if (col === fromCol && fromIdx < index) index--
    const target = l.cols[col]
    item.h = target.items.length ? 1 / target.items.length : 1
    target.items.splice(index, 0, item)
  }
  normalise(l)
  saveLayout()
}

// resizing: move the line between two visible neighbours (fractions of the
// visible ones, so hidden panels keep their share for later)
export function resize (sizes: number[], i: number, j: number, deltaPx: number, totalPx: number, shown: number[]) {
  if (!totalPx) return
  const visible = shown.reduce((a, k) => a + sizes[k], 0)
  let d = deltaPx / totalPx * visible
  d = Math.max(MIN - sizes[i], Math.min(sizes[j] - MIN, d))
  sizes[i] += d
  sizes[j] -= d
}

// Settings → Panels → Where panels show → Orbhoarder window switched back on: put the
// panel back on the All tab if it was taken off
export function useSettingsSync () {
  for (const p of ALL_PANELS) {
    if (!p.settingsKey) continue
    const k = p.settingsKey
    watch(() => inWindow(k), (on, was) => { if (on && was === false && !inLayout(p.id)) addPanel(p.id) })
  }
}
