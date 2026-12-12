// Deathloom fork (backlog #24, 11 Dec 2026): what a map you price check should earn
// you, from your own Farming log (This session's map runs with loot). PoE1: the runs
// of this same map when you have at least 3; otherwise (and in PoE2, where a
// waystone doesn't name the map) your current farming strategy, or your recent maps.
// Unique and Blighted maps get no map basis (they earn differently).
// A prediction from your own history, nothing more: it says how many runs it is from.
// Pure: tests/map-profit.test.mjs.
import type { FarmRun } from '../market-history/market-tools'

export type ProfitBasis = 'map' | 'strategy' | 'recent'
export interface MapProfit {
  basis: ProfitBasis
  // the map's name, or the strategy
  label: string
  maps: number
  perMap: number
  perHour: number
  minutesPerMap: number
}

const DAY = 86_400_000
const MAP_MIN = 3
const OTHER_MIN = 5

// 'MapWorldsLavaChamber' → 'Lava Chamber', 'MapStrand' → 'Strand'
export function codeName (code: string): string {
  return code.replace(/^Map/, '').replace(/^Worlds/, '').replace(/([a-z])([A-Z])/g, '$1 $2').trim()
}

function codeOf (r: FarmRun): string {
  return r.id.split('|')[1] ?? ''
}

// the map's own name from its base type ('Strand Map' → 'Strand'); null for maps
// that earn differently from the plain map (unique, Blighted, Blight-ravaged)
export function mapNameOf (baseType: string | undefined, rawText: string, unique: boolean): string | null {
  if (!baseType || unique) return null
  const head = rawText.split(/\r?\n/).slice(0, 6).join('\n')
  if (/\bBlight(ed|-ravaged)\b/.test(head) || /^Blight(ed|-ravaged) /.test(baseType)) return null
  const m = /^(.+) Map$/.exec(baseType.trim())
  return m ? m[1] : null
}

function stat (runs: readonly FarmRun[]): Omit<MapProfit, 'basis' | 'label'> {
  const profit = runs.reduce((a, r) => a + r.loot - r.cost, 0)
  const ms = runs.reduce((a, r) => a + r.ms, 0)
  return {
    maps: runs.length,
    perMap: profit / runs.length,
    perHour: ms > 0 ? profit / (ms / 3_600_000) : 0,
    minutesPerMap: ms / runs.length / 60_000
  }
}

// mapName: from mapNameOf (null: no map basis, as for PoE2 waystones); strategy: the
// current farming strategy ('' = 'No strategy set', as the runs store it)
export function predictMapProfit (runs: readonly FarmRun[], mapName: string | null, strategy: string, now: number, league?: string): MapProfit | null {
  const ok = (r: FarmRun) => r.ms > 0 && Number.isFinite(r.loot) && Number.isFinite(r.cost) && r.at <= now
  // this league's runs when the runs say which league (older runs have none)
  const pool = runs.filter(r => ok(r) && (!league || !r.league || r.league === league))
  const month = pool.filter(r => now - r.at <= 30 * DAY)

  if (mapName) {
    const same = month.filter(r => codeName(codeOf(r)) === mapName)
    if (same.length >= MAP_MIN) return { basis: 'map', label: mapName, ...stat(same) }
  }
  const strat = strategy.trim() || 'No strategy set'
  const same = month.filter(r => r.strategy === strat)
  if (same.length >= OTHER_MIN) return { basis: 'strategy', label: strat, ...stat(same) }
  const recent = pool.filter(r => now - r.at <= 14 * DAY)
  if (recent.length >= OTHER_MIN) return { basis: 'recent', label: 'your maps of the last 14 days', ...stat(recent) }
  return null
}
