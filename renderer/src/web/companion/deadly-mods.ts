// Deathloom fork (idea 17, deadly map mods memory): when you die in a map you
// price checked, its mods are remembered with a death count. The next map check
// that shows one of those mods again says so ("2 deaths in 2 maps with this mod").
// Stays on this PC; per game, like the other local lists.

import { gameKey } from '../game-storage'

export interface DeadlyMod {
  deaths: number
  maps: number
  // the map run (its start time) that last counted, so one map counts once in "maps"
  lastRun: number
  last: number
}
export type DeadlyStore = Record<string, DeadlyMod>

const KEY = 'deathloom.deadly-mods.v1'
const MAX = 300
// a mod is worth a warning once it was there for this many deaths
export const WARN_DEATHS = 2

export function recordDeath (store: DeadlyStore, mods: string[], run: number, now = Date.now()): DeadlyStore {
  const out: DeadlyStore = { ...store }
  for (const m of new Set(mods.map(s => s.trim()).filter(Boolean))) {
    const old = out[m]
    out[m] = old
      ? { deaths: old.deaths + 1, maps: old.lastRun === run ? old.maps : old.maps + 1, lastRun: run, last: now }
      : { deaths: 1, maps: 1, lastRun: run, last: now }
  }
  // keep the newest ones
  const entries = Object.entries(out)
  if (entries.length <= MAX) return out
  return Object.fromEntries(entries.sort((a, b) => b[1].last - a[1].last).slice(0, MAX))
}

export interface DeadlyHit { mod: string, deaths: number, maps: number }

export function deadlyHits (store: DeadlyStore, mods: string[], min = WARN_DEATHS): DeadlyHit[] {
  return [...new Set(mods)]
    .map(m => ({ mod: m, rec: store[m] }))
    .filter(x => x.rec && x.rec.deaths >= min)
    .map(x => ({ mod: x.mod, deaths: x.rec.deaths, maps: x.rec.maps }))
    .sort((a, b) => b.deaths - a.deaths)
}

export function hitLine (h: DeadlyHit): string {
  const d = `${h.deaths} death${h.deaths === 1 ? '' : 's'}`
  const m = `${h.maps} map${h.maps === 1 ? '' : 's'}`
  return `${d} in ${m} with this mod`
}

export function loadDeadly (): DeadlyStore {
  try {
    const v = JSON.parse(localStorage.getItem(gameKey(KEY)) ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    const out: DeadlyStore = {}
    for (const [k, r] of Object.entries(v as Record<string, Partial<DeadlyMod>>)) {
      if (r && typeof r.deaths === 'number' && typeof r.maps === 'number') {
        out[k] = { deaths: r.deaths, maps: r.maps, lastRun: Number(r.lastRun) || 0, last: Number(r.last) || 0 }
      }
    }
    return out
  } catch { return {} }
}

export function saveDeadly (store: DeadlyStore) {
  try { localStorage.setItem(gameKey(KEY), JSON.stringify(store)) } catch {}
}

export function forgetMods (store: DeadlyStore, mods: string[]): DeadlyStore {
  const drop = new Set(mods)
  return Object.fromEntries(Object.entries(store).filter(([k]) => !drop.has(k)))
}
