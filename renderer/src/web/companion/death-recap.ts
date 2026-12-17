// Deathloom fork (W11 Death recap, idea from guybnd/woke-poe-trade, MIT; own
// rewrite): when your character dies (Client.txt "X has been slain."), a small
// card over the game says where, how often this map / session, and which mods
// of the map you price checked before it were marked dangerous for your build.
// Only the game's own log and this PC's map checks are used; nothing is sent.

import { currentMapMs, sessionHints, isMapArea, type PlaySession } from './play-session'
import { gameKey } from '../game-storage'

// ---- the last map you price checked (written by the map check) ----

export interface MapCheckNote {
  at: number
  name: string
  // mods marked dangerous for the active build (or on its "can't run" list)
  risky: Array<{ text: string, reason: string }>
  // every explicit mod of the map, as a template ("#% increased ..."), for the
  // deadly mods memory
  mods?: string[]
}

const NOTE_KEY = 'deathloom.last-map-check.v1'
const RECAP_ON_KEY = 'deathloom.death-recap.on.v1'

export function saveMapCheckNote (note: MapCheckNote) {
  try { localStorage.setItem(gameKey(NOTE_KEY), JSON.stringify({ ...note, risky: note.risky.slice(0, 8), mods: note.mods?.slice(0, 20) })) } catch {}
}

export function loadMapCheckNote (): MapCheckNote | null {
  try {
    const v = JSON.parse(localStorage.getItem(gameKey(NOTE_KEY)) ?? 'null')
    if (!v || typeof v.at !== 'number' || typeof v.name !== 'string' || !Array.isArray(v.risky)) return null
    return {
      at: v.at,
      name: v.name,
      risky: (v.risky as Array<{ text?: unknown, reason?: unknown } | null>)
        .filter((r): r is { text: string, reason?: unknown } => !!r && typeof r.text === 'string')
        .map(r => ({ text: r.text, reason: String(r.reason ?? '') })),
      mods: Array.isArray(v.mods) ? (v.mods as unknown[]).filter((m): m is string => typeof m === 'string') : undefined
    }
  } catch { return null }
}

export function deathRecapOn (): boolean {
  try { return localStorage.getItem(RECAP_ON_KEY) !== '0' } catch { return true }
}
export function setDeathRecapOn (on: boolean) {
  try { localStorage.setItem(RECAP_ON_KEY, on ? '1' : '0') } catch {}
}
export const DEATH_RECAP_ON_KEY = RECAP_ON_KEY

// ---- the recap ----

export interface DeathRecap {
  where: string
  level: number | null
  inMap: boolean
  // deaths in this map (this one included) and this session
  mapDeaths: number
  sessionDeaths: number
  // time in this map before the death
  mapMs: number | null
  // the map you checked just before entering this one
  checked: MapCheckNote | null
  // when this map run started (the deadly mods memory counts each map once)
  runStart: number | null
  tips: string[]
}

// a map check counts for this map if it was done in the half hour before the
// map opened (or while in it)
const CHECK_WINDOW_MS = 30 * 60 * 1000

export function deathRecap (s: PlaySession, note: MapCheckNote | null, now = Date.now()): DeathRecap {
  const run = s.maps[s.maps.length - 1]
  const inMap = !!(run && s.here && run.seed === s.here.seed && run.code === s.here.code && isMapArea(s.here.code))
  const mapDeaths = inMap ? run.deaths : 0
  const checked = inMap && note && note.at <= now && run.start - note.at <= CHECK_WINDOW_MS ? note : null
  const tips: string[] = []
  if (checked?.risky.length) {
    tips.push(`The map you checked had ${checked.risky.length} mod${checked.risky.length === 1 ? '' : 's'} marked dangerous for your build.`)
  }
  if (mapDeaths >= 2) tips.push(`${mapDeaths} deaths in this map. Weigh finishing it against the experience you lose.`)
  for (const h of sessionHints(s, now)) if (h.warn && /died/.test(h.text)) tips.push(h.text)
  if (!tips.length && s.deaths >= 3) tips.push('Build → Progress → Boss readiness shows your max hit and resistances.')
  return {
    where: s.here?.name || s.here?.code || 'Unknown area',
    level: inMap ? run.level : null,
    inMap,
    mapDeaths,
    sessionDeaths: s.deaths,
    mapMs: inMap ? currentMapMs(s, now) : null,
    checked,
    runStart: inMap ? run.start : null,
    tips
  }
}

export function fmtMinutes (ms: number): string {
  const m = Math.floor(ms / 60_000)
  const sec = Math.floor((ms % 60_000) / 1000)
  return m ? `${m} min ${sec} s` : `${sec} s`
}
