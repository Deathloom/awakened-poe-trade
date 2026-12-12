// Deathloom fork (Q11): loot filter add-on part 2. The picked filter, "keep it updated",
// the last result and the last Shopping list, in this PC's storage (shared by the
// windows, so the Shopping panel and Settings → Loot filter see the same).
import { shallowRef } from 'vue'
import { Host } from '@/web/background/IPC'
import { gameKey } from '@/web/game-storage'
import {
  LF_SETTINGS_KEY, LF_STATUS_KEY, LF_WANTS_KEY, parseLfSettings, parseLfStatus, parseLfWants,
  type LootFilterSettings, type LootFilterStatus, type LootFilterWants
} from '@ipc/loot-filter'
import { LF_EDITS_KEY, MAX_EDITS, parseLfEdits, sameTarget, type LfEdit } from '@ipc/loot-filter-edit'
import { dropCheap, parseCheap, pushCheap, type CheapFind } from './vendor-trash'

// Deathloom fork (PoE2 parity P3): per game (PoE2 has its own filter folder and
// Shopping list): PoE1 keeps the old keys, PoE2 uses "<key>.poe2" (game-storage.ts)
function get (k: string): string | null { try { return localStorage.getItem(gameKey(k)) } catch { return null } }
function put (k: string, v: unknown) { try { localStorage.setItem(gameKey(k), JSON.stringify(v)) } catch {} }

export const lfSettings = shallowRef<LootFilterSettings>(parseLfSettings(get(LF_SETTINGS_KEY)))
export const lfStatus = shallowRef<LootFilterStatus | null>(parseLfStatus(get(LF_STATUS_KEY)))
export const lfLastWants = shallowRef(parseLfWants(get(LF_WANTS_KEY)))
// W8 loot filter editor: hide / re-tier edits, oldest first (every add-on write includes them)
export const lfEdits = shallowRef<LfEdit[]>(parseLfEdits(get(LF_EDITS_KEY)))
// backlog #31: cheap items the instant price card showed (offered for hiding)
const LF_CHEAP_KEY = 'lf-cheap'
export const lfCheap = shallowRef<CheapFind[]>(parseCheap(get(LF_CHEAP_KEY)))

// another window wrote it, or the game switched (game-storage pokes the new key)
window.addEventListener('storage', (e) => {
  if (e.key === gameKey(LF_SETTINGS_KEY)) lfSettings.value = parseLfSettings(get(LF_SETTINGS_KEY))
  if (e.key === gameKey(LF_STATUS_KEY)) lfStatus.value = parseLfStatus(get(LF_STATUS_KEY))
  if (e.key === gameKey(LF_WANTS_KEY)) lfLastWants.value = parseLfWants(get(LF_WANTS_KEY))
  if (e.key === gameKey(LF_EDITS_KEY)) lfEdits.value = parseLfEdits(get(LF_EDITS_KEY))
  if (e.key === gameKey(LF_CHEAP_KEY)) lfCheap.value = parseCheap(get(LF_CHEAP_KEY))
})

export function setLfSettings (s: Partial<LootFilterSettings>) {
  const next = parseLfSettings(JSON.stringify({ ...lfSettings.value, ...s }))
  lfSettings.value = next
  put(LF_SETTINGS_KEY, next)
}

export function setLfStatus (s: LootFilterStatus) {
  lfStatus.value = s
  put(LF_STATUS_KEY, s)
}

export function setLfLastWants (build: string, wants: LootFilterWants) {
  const v = { build, wants, at: new Date().toISOString() }
  lfLastWants.value = v
  put(LF_WANTS_KEY, v)
}

// Ask main to (re)write the add-on from `wants` and record the answer in lfStatus.
// auto: the automatic update (false: Settings → Loot filter → Update now). Own id
// range, so the Shopping panel's own requests aren't mixed up with these.
let nextId = 900000 + Math.floor(Math.random() * 50000)
const pending = new Map<number, boolean>()
Host.onEvent('MAIN->CLIENT::loot-filter', (e) => {
  const auto = pending.get(e.requestId)
  if (auto === undefined) return
  pending.delete(e.requestId)
  setLfStatus({ at: new Date().toISOString(), ok: e.ok, written: e.written, count: e.count, error: e.ok ? undefined : (e.error ?? 'Something went wrong.'), unchanged: e.unchanged, auto })
})
export function updateAddon (source: string, wants: LootFilterWants, auto: boolean) {
  nextId += 1
  pending.set(nextId, auto)
  Host.sendEvent({ name: 'CLIENT->MAIN::loot-filter', payload: { requestId: nextId, op: 'make', source, wants, auto: true, edits: lfEdits.value } })
}

// ---- W8 loot filter editor ----
function setEdits (list: LfEdit[]) {
  lfEdits.value = list.slice(-MAX_EDITS)
  put(LF_EDITS_KEY, lfEdits.value)
  // write the add-on straight away (with the last Shopping list, if any)
  const s = lfSettings.value
  if (s.source) updateAddon(s.source, lfLastWants.value?.wants ?? { bases: [], uniqueBases: [], gems: [] }, false)
}

// add an edit (newest wins in the file; undo takes it off and the one before counts again)
export function addLfEdit (e: Omit<LfEdit, 'id' | 'at'>) {
  const edit: LfEdit = { ...e, id: `e${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, at: new Date().toISOString() }
  setEdits([...lfEdits.value, edit])
}

export function removeLfEdit (id: string) {
  setEdits(lfEdits.value.filter(e => e.id !== id))
}

// undo the newest edit (of these items, when given)
export function undoLfEdit (target?: Pick<LfEdit, 'base' | 'rarity'>) {
  const list = lfEdits.value
  for (let i = list.length - 1; i >= 0; i--) {
    if (!target || sameTarget(list[i], target)) { setEdits(list.filter((_, j) => j !== i)); return }
  }
}

// ---- backlog #31: vendor-trash filter ----
function setCheap (list: CheapFind[]) {
  lfCheap.value = list
  put(LF_CHEAP_KEY, list)
}
export function noteCheap (find: CheapFind) {
  setCheap(pushCheap(parseCheap(get(LF_CHEAP_KEY)), find))
}
export function forgetCheap (base: string) {
  setCheap(dropCheap(lfCheap.value, base))
}
// hide it in the loot filter (like the editor's Hide, for the whole base) and take it off the list
export function hideCheap (base: string) {
  addLfEdit({ base, show: false, style: ['DisableDropSound'], label: 'Hide (cheap)' })
  forgetCheap(base)
}
