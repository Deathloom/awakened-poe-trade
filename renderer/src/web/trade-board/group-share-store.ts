// Deathloom fork (N12, N14): sharing switches (this PC, off by default), the
// publisher (overlay window only: it keeps your race card and Shopping list file up
// to date while sharing is on) and the group's files for the Friends → Group tab.
import { shallowRef } from 'vue'
import type { GroupFilesState } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { AppConfig, moduleEnabled } from '@/web/Config'
import { gameKey } from '../game-storage'
import { loadCharLevels, currentChar, progressOf, campaignMs, CHAR_LEVELS_KEY } from '../companion/char-level'
import { parseWants, BOARD_WANTS_KEY } from './matching'
import type { RaceCard, SharedShopping } from './group-share'
import { currentGoalShare, GOAL_BOARD_KEY } from './goal-board-store'
import type { GoalShare } from './goal-board'

export const GROUP_SHARE_KEY = 'deathloom.group-share.v1'
export interface GroupShareSettings { race: boolean, shopping: boolean, goals: boolean }

function readSettings (): GroupShareSettings {
  try {
    const v = JSON.parse(localStorage.getItem(GROUP_SHARE_KEY) ?? 'null')
    return { race: v?.race === true, shopping: v?.shopping === true, goals: v?.goals === true }
  } catch { return { race: false, shopping: false, goals: false } }
}
export const groupShare = shallowRef<GroupShareSettings>(readSettings())
export const groupFiles = shallowRef<GroupFilesState>({ available: false, own: '', files: [] })

let listening = false
function listen () {
  if (listening) return
  listening = true
  Host.onEvent('MAIN->CLIENT::group-files', (s) => { groupFiles.value = s })
  window.addEventListener('storage', (e) => { if (e.key === GROUP_SHARE_KEY) groupShare.value = readSettings() })
}
export function listGroupFiles () {
  listen()
  Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'list' } })
}

const gameOf = (): 'poe1' | 'poe2' => AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
const leagueOf = () => AppConfig().leagueId ?? ''

export function currentRaceCard (now = Date.now()): RaceCard | null {
  const levels = loadCharLevels()
  const ch = currentChar(levels)
  if (!ch) return null
  const p = progressOf(levels, ch.name)
  return {
    game: gameOf(),
    league: leagueOf(),
    char: ch.name,
    cls: ch.cls,
    level: ch.level,
    campaignMs: p ? campaignMs(p) : 0,
    deaths: p?.deaths ?? 0,
    endgame: p?.endgame === true,
    startAt: p?.startAt ?? 0,
    at: now
  }
}
export function currentShopping (now = Date.now()): SharedShopping {
  let names: string[] = []
  try { names = parseWants(localStorage.getItem(gameKey(BOARD_WANTS_KEY))) } catch {}
  return { game: gameOf(), league: leagueOf(), names: names.slice(0, 100), at: now }
}

// sends a file only when its content (not the time) changed since the last send
const lastSent = new Map<string, string>()
function send (kind: 'race' | 'shopping' | 'goals', data: (RaceCard | SharedShopping | GoalShare) | null) {
  if (!data) return
  const sig = JSON.stringify({ ...data, at: 0 })
  if (lastSent.get(kind) === sig) return
  lastSent.set(kind, sig)
  Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'write', kind, data: data as unknown as Record<string, unknown> } })
}
export function publishNow () {
  const s = groupShare.value
  if (s.race) send('race', currentRaceCard())
  if (s.shopping) send('shopping', currentShopping())
  if (s.goals) send('goals', currentGoalShare())
}

export function setGroupShare (patch: Partial<GroupShareSettings>) {
  const next = { ...groupShare.value, ...patch }
  groupShare.value = next
  try { localStorage.setItem(GROUP_SHARE_KEY, JSON.stringify(next)) } catch {}
  for (const kind of ['race', 'shopping', 'goals'] as const) {
    if (patch[kind] === false) {
      lastSent.delete(kind)
      Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'remove', kind } })
    }
  }
  publishNow()
}

// Overlay window only (runs as long as Orbhoarder does)
export function startGroupSharePublisher () {
  listen()
  // the Shopping list changed in another window, or a setting changed there
  window.addEventListener('storage', (e) => {
    if (e.key === gameKey(BOARD_WANTS_KEY) || e.key === gameKey(GOAL_BOARD_KEY) || e.key === GROUP_SHARE_KEY || e.key === CHAR_LEVELS_KEY) publishNow()
  })
  // levels are recorded in this window: check now and then (a send only when something changed)
  // W15: not while Friends is switched off in Settings → Switchboard
  const timed = () => { if (moduleEnabled('friends')) publishNow() }
  setInterval(timed, 5 * 60_000)
  setTimeout(timed, 60_000)
}
