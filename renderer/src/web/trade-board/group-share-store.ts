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
import type { GroupStatus, RaceCard, SharedDrops, SharedLearn, SharedShopping, SharedStatus, SharedWatch, SharedWeek } from './group-share'
import { watchlist, WATCHLIST_KEY } from '../market-history/watchlist'
import { usePriceAlerts } from '../market-history/price-alerts-store'
import { BEST_DROPS_KEY, BEST_SHARE, loadBestDrops } from '../companion/best-drops'
import { FARM_RUNS_KEY, loadFarmRuns, loadSetups, mergeRuns, runsFromSession, weeklyReport } from '../market-history/market-tools'
import { loadMapCost, loadPlaySession } from '../companion/play-session'
import { currentGoalShare, GOAL_BOARD_KEY } from './goal-board-store'
import type { GoalShare } from './goal-board'
import { START_TICKS_KEY, startSteps, stepStates } from '../learn/start-here'
import { currentCharName, loadStartTicks, readStartFacts } from '../learn/learn-facts'

export const GROUP_SHARE_KEY = 'deathloom.group-share.v1'
export interface GroupShareSettings { race: boolean, shopping: boolean, goals: boolean, week: boolean, drops: boolean, learn: boolean, watch: boolean }

function readSettings (): GroupShareSettings {
  try {
    const v = JSON.parse(localStorage.getItem(GROUP_SHARE_KEY) ?? 'null')
    return { race: v?.race === true, shopping: v?.shopping === true, goals: v?.goals === true, week: v?.week === true, drops: v?.drops === true, learn: v?.learn === true, watch: v?.watch === true }
  } catch { return { race: false, shopping: false, goals: false, week: false, drops: false, learn: false, watch: false } }
}
export const groupShare = shallowRef<GroupShareSettings>(readSettings())
export const groupFiles = shallowRef<GroupFilesState>({ available: false, own: '', files: [] })

let listening = false
function listen () {
  if (listening) return
  listening = true
  Host.onEvent('MAIN->CLIENT::group-files', (s) => { groupFiles.value = s })
  window.addEventListener('storage', (e) => {
    if (e.key === GROUP_SHARE_KEY) groupShare.value = readSettings()
    if (e.key === gameKey(GROUP_STATUS_KEY)) ownStatus.value = readOwnStatus()
  })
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

// backlog #39: your own status chip (this PC, per game); null = none shared
export const GROUP_STATUS_KEY = 'deathloom.group-status.v1'
function readOwnStatus (): { status: GroupStatus, note: string, at: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(gameKey(GROUP_STATUS_KEY)) ?? 'null')
    return v && ['ready', 'trade', 'afk'].includes(v.status) ? { status: v.status, note: typeof v.note === 'string' ? v.note.slice(0, 60) : '', at: Number(v.at) || 0 } : null
  } catch { return null }
}
export const ownStatus = shallowRef(readOwnStatus())
export function setOwnStatus (status: GroupStatus | null, note = '') {
  const v = status ? { status, note: note.trim().slice(0, 60), at: Date.now() } : null
  ownStatus.value = v
  try {
    if (v) localStorage.setItem(gameKey(GROUP_STATUS_KEY), JSON.stringify(v))
    else localStorage.removeItem(gameKey(GROUP_STATUS_KEY))
  } catch {}
  if (v) {
    send('status', { game: gameOf(), ...v })
  } else {
    lastSent.delete('status')
    Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'remove', kind: 'status' } })
  }
}

// sends a file only when its content (not the time) changed since the last send
const lastSent = new Map<string, string>()
// backlog #40: your last 7 days of farming (totals only), for the group recap
export function currentWeek (now = Date.now()): SharedWeek | null {
  const runs = mergeRuns(loadFarmRuns(), runsFromSession(loadPlaySession().maps, loadMapCost(), undefined, loadSetups()))
  const w = weeklyReport(runs, now, 1)
  if (!w) return null
  return { game: gameOf(), league: leagueOf(), maps: w.maps, hours: Math.round(w.hours * 10) / 10, profit: Math.round(w.profit), best: w.strategies[0]?.name ?? '', at: now }
}

// 22 Dec idea 31: your top drops of the league (this game), for the best drops wall
export function currentDrops (now = Date.now()): SharedDrops | null {
  const b = loadBestDrops()
  if (!b.drops.length || b.league !== leagueOf()) return null
  return { game: gameOf(), league: b.league, top: b.drops.slice(0, BEST_SHARE).map(d => ({ name: d.name, value: Math.round(d.value * 10) / 10, count: d.count })), at: now }
}

// 100 ideas #56: your Start here steps (this game, the character you play now)
export function currentLearn (now = Date.now()): SharedLearn {
  const states = stepStates(startSteps(gameOf()), readStartFacts(now), loadStartTicks())
  const done = states.filter(s => s.done).map(s => s.id)
  return { game: gameOf(), char: currentCharName() ?? '', done, total: states.length, next: states.find(s => !s.done)?.label ?? '', at: now }
}

// 100 ideas #69: the items you watch in this league, with your price alert lines on them
export function currentWatch (now = Date.now()): SharedWatch | null {
  const league = leagueOf()
  const rules = usePriceAlerts().state.value.rules
  const g2 = gameOf() === 'poe2' ? 'poe2' : undefined
  const items = watchlist.value.filter(w => w.league === league).slice(0, 50).map(w => ({
    ns: w.ns,
    name: w.name,
    ...(w.variant ? { variant: w.variant } : {}),
    label: w.label,
    lines: rules.filter(r => r.league === league && r.game === g2 && r.name === w.name && (r.variant ?? '') === (w.variant ?? '')).slice(0, 4).map(r => ({ dir: r.dir, value: r.value, unit: r.unit }))
  }))
  return items.length ? { game: gameOf(), league, items, at: now } : null
}

function send (kind: 'race' | 'shopping' | 'goals' | 'status' | 'week' | 'drops' | 'learn' | 'watch', data: (RaceCard | SharedShopping | GoalShare | SharedStatus | SharedWeek | SharedDrops | SharedLearn | SharedWatch) | null) {
  if (!data) return
  // a status set again counts as new (its time is what friends see)
  const sig = JSON.stringify(kind === 'status' ? data : { ...data, at: 0 })
  if (lastSent.get(kind) === sig) return
  lastSent.set(kind, sig)
  Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'write', kind, data: data as unknown as Record<string, unknown> } })
}
export function publishNow () {
  const s = groupShare.value
  if (s.race) send('race', currentRaceCard())
  if (s.shopping) send('shopping', currentShopping())
  if (s.goals) send('goals', currentGoalShare())
  if (s.week) {
    const w = currentWeek()
    // no maps in the last 7 days: take the old totals down
    if (w) send('week', w)
    else if (lastSent.get('week') !== 'none') {
      lastSent.set('week', 'none')
      Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'remove', kind: 'week' } })
    }
  }
  if (s.learn) send('learn', currentLearn())
  if (s.watch) {
    const w = currentWatch()
    if (w) send('watch', w)
    else if (lastSent.get('watch') !== 'none') {
      lastSent.set('watch', 'none')
      Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'remove', kind: 'watch' } })
    }
  }
  if (s.drops) {
    const d = currentDrops()
    if (d) send('drops', d)
    else if (lastSent.get('drops') !== 'none') {
      lastSent.set('drops', 'none')
      Host.sendEvent({ name: 'CLIENT->MAIN::group-files', payload: { op: 'remove', kind: 'drops' } })
    }
  }
}

export function setGroupShare (patch: Partial<GroupShareSettings>) {
  const next = { ...groupShare.value, ...patch }
  groupShare.value = next
  try { localStorage.setItem(GROUP_SHARE_KEY, JSON.stringify(next)) } catch {}
  for (const kind of ['race', 'shopping', 'goals', 'week', 'drops', 'learn', 'watch'] as const) {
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
    if (e.key === gameKey(BOARD_WANTS_KEY) || e.key === gameKey(GOAL_BOARD_KEY) || e.key === GROUP_SHARE_KEY || e.key === gameKey(CHAR_LEVELS_KEY) || e.key === gameKey(FARM_RUNS_KEY) || e.key === gameKey(BEST_DROPS_KEY) || e.key?.startsWith(gameKey(START_TICKS_KEY)) || e.key === gameKey(WATCHLIST_KEY)) publishNow()
  })
  // levels are recorded in this window: check now and then (a send only when something changed)
  // W15: not while Friends is switched off in Settings → Switchboard
  const timed = () => { if (moduleEnabled('friends')) publishNow() }
  setInterval(timed, 5 * 60_000)
  setTimeout(timed, 60_000)
}
