// Deathloom fork: this play session from Client.txt: maps run and their time,
// league mechanics met (by the NPC that speaks), deaths, trades, levelling
// pace, loading screens and disconnects. Only reads the game's own log
// (allowed by GGG); nothing is sent anywhere. Recorded by the overlay window,
// shown in the Orbhoarder window.

import { parseLogLine } from './game-log'
import { AppConfig } from '@/web/Config'
import { archiveRuns, loadSetups, loadStrategy, runsFromSession } from '../market-history/market-tools'
import { gameKey } from '../game-storage'

export interface MapRun {
  code: string
  name: string
  level: number
  seed: string
  start: number
  // time spent inside this map instance (town / hideout trips not counted)
  ms: number
  deaths: number
  mechanics: string[]
  // loot value in chaos, added by the player (Map profit)
  loot?: number
  // Deathloom fork (20 Nov): farming strategy the player had set when the map started
  strategy?: string
  league?: string
}

export interface PlaySession {
  start: number
  lastAt: number
  maps: MapRun[]
  // instance you're in now
  here?: { seed: string, code: string, at: number, mechanics: string[], name?: string, afkMs?: number }
  // Deathloom fork (N20): AFK from Client.txt ("AFK mode is now ON/OFF"). While it is
  // on, map and area time stand still; afkMs = AFK time this session (finished stretches)
  afkSince?: number
  afkMs?: number
  // Deathloom fork (W11): drops you counted this session (item name → count)
  drops?: Record<string, number>
  // time per area this session (ms, by area name), for "where the time went"
  zones?: Record<string, number>
  mechanics: Record<string, number>
  deaths: number
  trades: number
  // last loading screens (seconds) + total count
  loads: number[]
  loadCount: number
  disconnects: Array<{ at: number, reason: string }>
  // level-up times per character
  levels: Record<string, Array<{ level: number, at: number }>>
}

export const PLAY_SESSION_KEY = 'deathloom.play-session.v1'
// the session before this one (summary card), and what one map costs to run
export const LAST_SESSION_KEY = 'deathloom.play-session.last.v1'
export const MAP_COST_KEY = 'deathloom.map-cost.v1'
// Deathloom fork: a storage event is for the map cost of the game being
// played (PoE2 keeps its own, "<key>.poe2"); comparing the bare key missed PoE2's
export function isMapCostKey (key: string | null, game?: 'poe1' | 'poe2'): boolean {
  return key != null && key === gameKey(MAP_COST_KEY, game)
}
// no log line for this long: a new session starts
const NEW_SESSION_MS = 2 * 60 * 60 * 1000
// time between two area changes longer than this isn't counted (AFK / closed game)
const GAP_MS = 20 * 60 * 1000

// League NPCs that speak when their mechanic is in the area: speaker (name
// before the comma, lower case) -> mechanic
const MECHANIC_SPEAKERS: Record<string, string> = {
  'einhar': 'Bestiary',
  'alva valai': 'Incursion',
  'alva': 'Incursion',
  'niko': 'Delve',
  'jun': 'Betrayal',
  'sister cassia': 'Blight',
  'oshabi': 'Harvest',
  'strange voice': 'Delirium',
  'the envoy': 'Envoy',
  'the maven': 'Maven',
  'sirus': 'Sirus',
  'al-hezmin': 'Conqueror',
  'veritania': 'Conqueror',
  'drox': 'Conqueror',
  'baran': 'Conqueror',
  'zana': 'Zana',
  'tujen': 'Expedition',
  'rog': 'Expedition',
  'gwennen': 'Expedition',
  'dannig': 'Expedition',
  'the trialmaster': 'Ultimatum'
}

function currentLeague (): string | undefined {
  try { return AppConfig().leagueId || undefined } catch { return undefined }
}

export function mechanicOf (speaker: string): string | null {
  const key = speaker.split(',')[0].trim().toLowerCase()
  return MECHANIC_SPEAKERS[key] ?? null
}

export function isMapArea (code: string): boolean {
  return /^Map/i.test(code) && !/Hideout/i.test(code)
}

export function emptySession (now = Date.now()): PlaySession {
  return { start: now, lastAt: now, maps: [], mechanics: {}, deaths: 0, trades: 0, loads: [], loadCount: 0, disconnects: [], levels: {} }
}

export function loadPlaySession (): PlaySession {
  try {
    const raw = JSON.parse(localStorage.getItem(gameKey(PLAY_SESSION_KEY)) ?? 'null')
    if (raw && typeof raw === 'object' && Array.isArray(raw.maps)) return { ...emptySession(raw.start), ...raw }
  } catch {}
  return emptySession()
}

export function savePlaySession (s: PlaySession) {
  try { localStorage.setItem(gameKey(PLAY_SESSION_KEY), JSON.stringify(s)) } catch {}
}

// ---- Session summary (the session before this one) ----------------------
export interface SessionSummary {
  start: number
  end: number
  maps: number
  mapMs: number
  deaths: number
  trades: number
  loot: number
  cost: number
  // levels gained per character
  levels: Array<{ char: string, from: number, to: number }>
  topZone?: { name: string, ms: number }
  mechanics: Array<[string, number]>
}

export function summarize (s: PlaySession, cost = loadMapCost()): SessionSummary {
  const maps = s.maps.filter(m => m.ms > 0)
  const top = topZones(s, 1, s.lastAt)[0]
  return {
    start: s.start,
    end: s.lastAt,
    maps: maps.length,
    mapMs: maps.reduce((a, m) => a + m.ms, 0),
    deaths: s.deaths,
    trades: s.trades,
    loot: maps.reduce((a, m) => a + (m.loot ?? 0), 0),
    cost: cost * maps.length,
    levels: Object.entries(s.levels)
      .filter(([, l]) => l.length > 1)
      .map(([char, l]) => ({ char, from: l[0].level, to: l[l.length - 1].level })),
    topZone: top,
    mechanics: Object.entries(s.mechanics).sort((a, b) => b[1] - a[1]).slice(0, 5)
  }
}

export function loadLastSession (): SessionSummary | null {
  try {
    const raw = JSON.parse(localStorage.getItem(gameKey(LAST_SESSION_KEY)) ?? 'null')
    return raw && typeof raw === 'object' && typeof raw.start === 'number' ? raw : null
  } catch { return null }
}

// 100 ideas #22: the last few session summaries (newest first), for Session compare
export const RECENT_SESSIONS_KEY = 'orbhoarder-local.play-sessions.recent.v1'
export const MAX_RECENT_SESSIONS = 5
export function loadRecentSessions (): SessionSummary[] {
  try {
    const v = JSON.parse(localStorage.getItem(gameKey(RECENT_SESSIONS_KEY)) ?? '[]')
    const list = Array.isArray(v) ? v.filter((x): x is SessionSummary => x && typeof x === 'object' && typeof x.start === 'number' && typeof x.end === 'number') : []
    if (list.length) return list.slice(0, MAX_RECENT_SESSIONS)
    // until one is kept: the last session (kept since before this list)
    const last = loadLastSession()
    return last ? [last] : []
  } catch { return [] }
}

// keep a summary of a finished session (skipped when nothing happened in it)
export function keepLastSession (s: PlaySession) {
  // Deathloom fork (20 Nov): finished maps with loot go to the farming history (Market → Farming)
  archiveRuns(runsFromSession(s.maps, loadMapCost(), undefined, loadSetups()))
  if (!s.maps.length && !s.deaths && !Object.keys(s.levels).length && s.lastAt - s.start < 10 * 60_000) return
  const sum = summarize(s)
  try { localStorage.setItem(gameKey(LAST_SESSION_KEY), JSON.stringify(sum)) } catch {}
  try { localStorage.setItem(gameKey(RECENT_SESSIONS_KEY), JSON.stringify([sum, ...loadRecentSessions().filter(x => x.start !== sum.start)].slice(0, MAX_RECENT_SESSIONS))) } catch {}
}

// ---- Map profit ----------------------------------------------------------
export function loadMapCost (): number {
  try {
    const v = Number(localStorage.getItem(gameKey(MAP_COST_KEY)))
    return Number.isFinite(v) && v > 0 ? v : 0
  } catch { return 0 }
}

export function saveMapCost (chaos: number) {
  try { localStorage.setItem(gameKey(MAP_COST_KEY), String(Math.max(0, chaos || 0))) } catch {}
}

// add (or with set, replace) loot value on a map of the session; reads the
// newest copy so the overlay's recording isn't overwritten
export function addMapLoot (seed: string, code: string, chaos: number, set = false): PlaySession {
  const s = loadPlaySession()
  const run = s.maps.find(m => m.seed === seed && m.code === code)
  if (run) {
    run.loot = Math.max(0, Math.round(((set ? 0 : (run.loot ?? 0)) + chaos) * 10) / 10)
    savePlaySession(s)
  }
  return s
}

// Deathloom fork (W11): count a drop (qty < 0 takes some off); reads the newest copy
export const MAX_DROP_KINDS = 40
export function countDrop (s: PlaySession, name: string, qty = 1): PlaySession {
  const n = name.trim().slice(0, 80)
  if (!n || !Number.isFinite(qty) || qty === 0) return s
  const drops = { ...(s.drops ?? {}) }
  if (!(n in drops) && qty > 0 && Object.keys(drops).length >= MAX_DROP_KINDS) return s
  const next = Math.max(0, Math.round((drops[n] ?? 0) + qty))
  drops[n] = next
  return { ...s, drops: Object.fromEntries(Object.entries(drops).filter(([, c]) => c > 0)) }
}
export function addDrop (name: string, qty = 1): PlaySession {
  const s = countDrop(loadPlaySession(), name, qty)
  savePlaySession(s)
  return s
}

// profit per hour of map time (null until there's loot and some map time)
export function mapProfit (s: PlaySession, cost: number, now = Date.now()): { loot: number, cost: number, perHour: number | null, perMap: number | null } {
  const runs = s.maps.filter(m => m.ms > 0 || m.loot)
  const loot = runs.reduce((a, m) => a + (m.loot ?? 0), 0)
  const total = cost * runs.length
  const live = currentMapMs(s, now)
  const ms = runs.reduce((a, m) => a + m.ms, 0) + (live != null ? live - (s.maps[s.maps.length - 1]?.ms ?? 0) : 0)
  return {
    loot,
    cost: total,
    perHour: loot > 0 && ms > 5 * 60_000 ? (loot - total) / (ms / 3600000) : null,
    perMap: loot > 0 && runs.length ? (loot - total) / runs.length : null
  }
}

// AFK time inside the current instance up to `now` (finished stretches + the open one)
function hereAfk (s: PlaySession, now: number): number {
  if (!s.here) return 0
  const open = s.afkSince != null && now > s.afkSince ? now - Math.max(s.afkSince, s.here.at) : 0
  return (s.here.afkMs ?? 0) + Math.max(0, open)
}

// time spent in the current instance up to `now`, AFK left out (0 after a long gap)
function hereMs (s: PlaySession, now: number): number {
  if (!s.here || now <= s.here.at || now - s.here.at >= GAP_MS) return 0
  return Math.max(0, now - s.here.at - hereAfk(s, now))
}

// AFK time this session, the open stretch included
export function sessionAfkMs (s: PlaySession, now = Date.now()): number {
  return (s.afkMs ?? 0) + (s.afkSince != null && now > s.afkSince ? now - s.afkSince : 0)
}

function lineTime (line: string): number | null {
  const m = line.match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)/)
  if (!m) return null
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()
}

// Client.txt lines -> updated session (null: nothing changed). `me`: the
// character the levelling planner follows (party members die and level too).
export function applySessionLines (start: PlaySession, lines: string[], lang: string, me: string, now = Date.now()): PlaySession | null {
  let s: PlaySession | null = null
  const edit = (ts: number) => {
    if (!s) {
      s = structuredClone(start)
      if (ts - s.lastAt > NEW_SESSION_MS) {
        keepLastSession(s)
        s = emptySession(ts)
      }
    }
    s.lastAt = Math.max(s.lastAt, ts)
    return s
  }
  const currentRun = (v: PlaySession) => {
    const run = v.maps[v.maps.length - 1]
    return run && v.here && run.seed === v.here.seed && run.code === v.here.code ? run : null
  }
  for (const line of lines) {
    const ev = parseLogLine(line, lang)
    if (!ev) continue
    const ts = lineTime(line) ?? now
    if (ev.type === 'area') {
      const v = edit(ts)
      // time in the instance we're leaving
      const run = currentRun(v)
      const spent = hereMs(v, ts)
      if (run && spent > 0) run.ms += spent
      // time per area (town and hideout too)
      if (v.here && spent > 0) {
        const key = v.here.name || v.here.code
        const zones = Object.entries({ ...v.zones, [key]: (v.zones?.[key] ?? 0) + spent })
        // keep the 60 biggest
        v.zones = Object.fromEntries(zones.length > 60 ? zones.sort((a, b) => b[1] - a[1]).slice(0, 60) : zones)
      }
      const seed = ev.seed ?? `${ev.code}@${ts}`
      const back = v.here?.seed === seed
      v.here = { seed, code: ev.code, at: ts, mechanics: back ? v.here!.mechanics : [] }
      // a new map, or back into one opened earlier (portal from hideout)
      if (isMapArea(ev.code) && !v.maps.some(m => m.seed === seed && m.code === ev.code)) {
        v.maps.push({ code: ev.code, name: '', level: ev.level, seed, start: ts, ms: 0, deaths: 0, mechanics: [], strategy: loadStrategy() || undefined, league: currentLeague() })
        if (v.maps.length > 60) v.maps.shift()
      } else if (isMapArea(ev.code)) {
        // returning to an earlier map: move it to the end so it's the current one
        const i = v.maps.findIndex(m => m.seed === seed && m.code === ev.code)
        v.maps.push(...v.maps.splice(i, 1))
        v.here.mechanics = v.maps[v.maps.length - 1].mechanics.slice()
      }
    } else if (ev.type === 'afk') {
      const v = edit(ts)
      if (ev.on) {
        v.afkSince ??= ts
      } else if (v.afkSince != null) {
        const ms = Math.max(0, ts - v.afkSince)
        // an AFK stretch longer than the gap rule is already left out by it
        if (ms < GAP_MS) {
          v.afkMs = (v.afkMs ?? 0) + ms
          if (v.here) v.here.afkMs = (v.here.afkMs ?? 0) + Math.max(0, ts - Math.max(v.afkSince, v.here.at))
        }
        v.afkSince = undefined
      }
    } else if (ev.type === 'zone') {
      const v = edit(ts)
      if (v.here && !v.here.name) v.here.name = ev.name
      const run = currentRun(v)
      if (run && !run.name) run.name = ev.name
    } else if (ev.type === 'speech') {
      const mech = mechanicOf(ev.speaker)
      if (!mech) continue
      const v = edit(ts)
      if (!v.here || v.here.mechanics.includes(mech)) continue
      v.here.mechanics.push(mech)
      v.mechanics[mech] = (v.mechanics[mech] ?? 0) + 1
      const run = currentRun(v)
      if (run && !run.mechanics.includes(mech)) run.mechanics.push(mech)
    } else if (ev.type === 'death') {
      if (me && ev.char !== me) continue
      const v = edit(ts)
      v.deaths++
      const run = currentRun(v)
      if (run) run.deaths++
    } else if (ev.type === 'tradeResult') {
      if (!ev.accepted) continue
      edit(ts).trades++
    } else if (ev.type === 'loading') {
      const v = edit(ts)
      v.loads = [...v.loads, ev.seconds].slice(-30)
      v.loadCount++
    } else if (ev.type === 'disconnect') {
      const v = edit(ts)
      v.disconnects = [...v.disconnects, { at: ts, reason: ev.reason }].slice(-20)
    } else if (ev.type === 'level') {
      const v = edit(ts)
      const list = (v.levels[ev.char] ?? []).filter(l => l.level < ev.level)
      v.levels[ev.char] = [...list, { level: ev.level, at: ts }].slice(-15)
      // keep a few characters only
      const names = Object.keys(v.levels)
      if (names.length > 6) {
        const last = (n: string) => v.levels[n][v.levels[n].length - 1]?.at ?? 0
        names.sort((a, b) => last(a) - last(b))
        v.levels = Object.fromEntries(Object.entries(v.levels).filter(([n]) => n !== names[0]))
      }
    }
  }
  return s
}

// Areas you spent the most time in this session (live time of the current one included)
export function topZones (s: PlaySession, n = 8, now = Date.now()): Array<{ name: string, ms: number }> {
  const zones = { ...s.zones }
  const live = hereMs(s, now)
  if (s.here && live > 0) {
    const key = s.here.name || s.here.code
    zones[key] = (zones[key] ?? 0) + live
  }
  return Object.entries(zones).map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms).slice(0, n)
}

// Time in the current map so far (live timer)
export function currentMapMs (s: PlaySession, now = Date.now()): number | null {
  const run = s.maps[s.maps.length - 1]
  if (!run || !s.here || run.seed !== s.here.seed || run.code !== s.here.code) return null
  return run.ms + hereMs(s, now)
}

export interface SessionHint { text: string, warn?: boolean }

export function sessionHints (s: PlaySession, now = Date.now()): SessionHint[] {
  const hints: SessionHint[] = []
  const recent = s.loads.slice(-15)
  if (recent.length >= 5) {
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length
    if (avg > 6) hints.push({ text: `Loading screens average ${avg.toFixed(1)} s. The game on an SSD loads much faster; closing other heavy programs helps too.` })
  }
  const lastHour = s.disconnects.filter(d => now - d.at < 60 * 60 * 1000)
  if (lastHour.length >= 2) hints.push({ text: `${lastHour.length} disconnects in the last hour. Try another gateway (on the login screen) or check your connection.`, warn: true })
  const maps = s.maps.filter(m => m.ms > 0)
  const deathMaps = maps.filter(m => m.deaths > 0).length
  if (maps.length >= 5 && deathMaps / maps.length >= 0.4) hints.push({ text: `You died in ${deathMaps} of ${maps.length} maps. Check your resistances and life/ES in the Build tab, or drop to lower-tier maps.`, warn: true })
  return hints
}
