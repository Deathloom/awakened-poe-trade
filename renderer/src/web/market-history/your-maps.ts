// Deathloom fork (100 ideas #16, #19, #20, #29): your maps, from the Farming log.
// Each map name: how many runs, average and best time, profit per hour (loot minus
// map cost, the runs you added loot to), and a star for favourites. Best and worst
// five by profit per hour among names with a few runs; the highest area level you
// ran. Only runs saved since 22 Dec 2026 carry the map's name. Pure (tested in
// tests/your-maps.test.mjs); favourites per game, this PC only.
import type { FarmRun } from './market-tools'

export const MAP_FAVS_KEY = 'orbhoarder-local.map-favourites.v1'
export const FEW_RUNS = 3

export interface MapRow { name: string, runs: number, avgMs: number, bestMs: number, perHour: number, profit: number, level: number, fav: boolean }

export function yourMaps (runs: readonly FarmRun[], favs: readonly string[]): MapRow[] {
  const by = new Map<string, FarmRun[]>()
  for (const r of runs) {
    const name = typeof r.name === 'string' ? r.name.trim() : ''
    if (!name || !(r.ms > 0)) continue
    const list = by.get(name) ?? []
    list.push(r)
    by.set(name, list)
  }
  return [...by.entries()].map(([name, list]) => {
    const ms = list.reduce((a, r) => a + r.ms, 0)
    const profit = list.reduce((a, r) => a + r.loot - r.cost, 0)
    const levels = list.map(r => r.level ?? 0).filter(l => l > 0)
    return {
      name,
      runs: list.length,
      avgMs: ms / list.length,
      bestMs: Math.min(...list.map(r => r.ms)),
      perHour: profit / (ms / 3600_000),
      profit,
      level: levels.length ? Math.max(...levels) : 0,
      fav: favs.includes(name)
    }
  }).sort((a, b) => b.perHour - a.perHour || b.runs - a.runs)
}

// best and worst five among names with at least FEW_RUNS runs (worst: lowest first)
export function bestAndWorst (rows: readonly MapRow[], n = 5): { best: MapRow[], worst: MapRow[] } {
  const enough = rows.filter(r => r.runs >= FEW_RUNS)
  const best = enough.slice(0, n)
  const worst = enough.slice(n).slice(-n).reverse()
  return { best, worst }
}

// 100 ideas #20: the highest area level among these runs (0 = none known)
export function highestLevel (runs: readonly FarmRun[]): number {
  return runs.reduce((m, r) => Math.max(m, r.level ?? 0), 0)
}

export function parseFavs (raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map(x => x.trim().slice(0, 60)))].slice(0, 100) : []
  } catch { return [] }
}

export function toggleFav (favs: readonly string[], name: string): string[] {
  return favs.includes(name) ? favs.filter(f => f !== name) : [...favs, name].slice(-100)
}
