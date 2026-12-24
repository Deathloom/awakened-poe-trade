// Deathloom fork (17 Dec 2026, backlog items 16 and 20): where you die, per
// league. From Client.txt: "You have entered X." counts a visit to X, and your
// character's "has been slain" line counts a death in the zone you're in. For a
// boss arena a visit is one try, so the same list shows boss tries and deaths.
// Kills aren't counted: the log has no line that says a boss died.
// Stored on this PC only, per game, for the last MAX_LEAGUES leagues.

import { parseLogLine } from './game-log'
import { gameKey } from '../game-storage'

// a map area ("Map…", not a hideout); same rule as play-session.ts
const isMapCode = (code: string) => /^Map/i.test(code) && !/Hideout/i.test(code)

export interface ZoneStat { visits: number, deaths: number }
export interface LeagueZones {
  zones: Record<string, ZoneStat>
  here: string | null
  updatedAt: number
  // 22 Dec ideas #13: names of the maps (map areas) entered this league, first visit first
  maps?: string[]
  // set when the last area generated was a map, until its name comes ("You have entered")
  mapNext?: boolean
}
export interface ZoneDeathStore { leagues: Record<string, LeagueZones> }
export interface ZoneRow { name: string, visits: number, deaths: number }

export const ZONE_DEATHS_KEY = 'deathloom.zone-deaths.v1'
export const MAX_LEAGUES = 4
export const MAX_ZONES = 200
export const MAX_MAPS = 300
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype'])
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0) ? Math.floor(v) : 0

export function parseZoneDeaths (raw: string | null): ZoneDeathStore {
  const out: ZoneDeathStore = { leagues: {} }
  try {
    const v = JSON.parse(raw ?? 'null')
    if (!v || typeof v.leagues !== 'object' || !v.leagues) return out
    for (const [lg, l] of Object.entries(v.leagues as Record<string, { zones?: unknown, here?: unknown, updatedAt?: unknown } | null>)) {
      if (!l || typeof l !== 'object' || UNSAFE.has(lg) || lg.length > 60) continue
      const zones: Record<string, ZoneStat> = {}
      for (const [name, z] of Object.entries((l.zones ?? {}) as Record<string, { visits?: unknown, deaths?: unknown } | null>)) {
        if (!z || typeof z !== 'object' || UNSAFE.has(name) || name.length > 80) continue
        zones[name] = { visits: n(z.visits), deaths: n(z.deaths) }
      }
      const ll = l as { maps?: unknown, mapNext?: unknown }
      const maps = Array.isArray(ll.maps) ? (ll.maps as unknown[]).filter((m): m is string => typeof m === 'string' && m.length > 0 && m.length <= 80).slice(0, MAX_MAPS) : []
      out.leagues[lg] = { zones, here: typeof l.here === 'string' && l.here.length <= 80 ? l.here : null, updatedAt: n(l.updatedAt), maps, mapNext: ll.mapNext === true }
    }
  } catch {}
  return out
}

export function loadZoneDeaths (): ZoneDeathStore {
  try { return parseZoneDeaths(localStorage.getItem(gameKey(ZONE_DEATHS_KEY))) } catch { return { leagues: {} } }
}
export function saveZoneDeaths (s: ZoneDeathStore) {
  try { localStorage.setItem(gameKey(ZONE_DEATHS_KEY), JSON.stringify(s)) } catch {}
}

// Client.txt lines -> updated store (null: nothing changed). `me` = your
// character's name ('' = not known yet: every death line counts).
export function applyZoneLines (start: ZoneDeathStore, lines: string[], lang: string, me: string, league: string, now = Date.now()): ZoneDeathStore | null {
  if (!league || UNSAFE.has(league)) return null
  let cur: LeagueZones | null = null
  const edit = () => {
    if (cur) return cur
    const was = start.leagues[league]
    cur = { zones: { ...(was?.zones ?? {}) }, here: was?.here ?? null, updatedAt: now, maps: [...(was?.maps ?? [])], mapNext: was?.mapNext === true }
    return cur
  }
  for (const line of lines) {
    const ev = parseLogLine(line, lang)
    if (ev?.type === 'area') {
      const map = isMapCode(ev.code)
      if (map || start.leagues[league]?.mapNext || cur) edit().mapNext = map
    } else if (ev?.type === 'zone') {
      if (UNSAFE.has(ev.name) || ev.name.length > 80) continue
      const l = edit()
      if (l.mapNext) {
        if (!l.maps!.includes(ev.name) && l.maps!.length < MAX_MAPS) l.maps!.push(ev.name)
        l.mapNext = false
      }
      const z = l.zones[ev.name] ?? { visits: 0, deaths: 0 }
      l.zones[ev.name] = { ...z, visits: z.visits + 1 }
      l.here = ev.name
    } else if (ev?.type === 'death') {
      if (me && ev.char !== me) continue
      const l = edit()
      if (!l.here) continue
      const z = l.zones[l.here] ?? { visits: 1, deaths: 0 }
      l.zones[l.here] = { ...z, deaths: z.deaths + 1 }
    }
  }
  if (!cur) return null
  const l: LeagueZones = cur
  // keep the zones that matter most when the list gets long
  const entries = Object.entries(l.zones)
  if (entries.length > MAX_ZONES) {
    l.zones = Object.fromEntries(entries.sort((a, b) => b[1].deaths - a[1].deaths || b[1].visits - a[1].visits).slice(0, MAX_ZONES))
  }
  const leagues = { ...start.leagues, [league]: l }
  const keep = Object.entries(leagues).sort((a, b) => b[1].updatedAt - a[1].updatedAt).slice(0, MAX_LEAGUES)
  return { leagues: Object.fromEntries(keep) }
}

// the zones you died in most this league, then the most visited (ties)
export function deadliestZones (s: ZoneDeathStore, league: string, top = 8): ZoneRow[] {
  const l = s.leagues[league]
  if (!l) return []
  return Object.entries(l.zones)
    .filter(([, z]) => z.deaths > 0)
    .map(([name, z]) => ({ name, ...z }))
    .sort((a, b) => b.deaths - a.deaths || a.visits - b.visits || a.name.localeCompare(b.name))
    .slice(0, top)
}

// 22 Dec ideas #13: maps entered this league (names in first-visit order)
export function mapsVisited (s: ZoneDeathStore, league: string): string[] {
  return s.leagues[league]?.maps ?? []
}
