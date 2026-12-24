// Deathloom fork (22 Dec ideas, #11 and #16): two lines for This session, both games.
// - Map level trend: the average area level of your last 10 finished maps against the
//   10 before, so you see whether you are holding your map or waystone tier.
// - What deaths cost: profit per hour of maps you died in against maps you didn't
//   (typed-in loot minus map cost), once there are a few of each.
// Area level, not tier: the log gives the level, and tiers map to levels differently
// per game. Pure (tested in tests/session-stats.test.mjs).

export interface StatRun { level: number, ms: number, deaths: number, loot?: number }

export interface LevelTrend { recent: number, before: number | null, change: number | null, text: string }

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
const r1 = (n: number) => Math.round(n * 10) / 10

export function levelTrend (runs: StatRun[], n = 10): LevelTrend | null {
  const lv = runs.filter(r => r.ms > 0 && Number.isFinite(r.level) && r.level > 0).map(r => r.level)
  if (lv.length < 3) return null
  const recent = r1(avg(lv.slice(-n)))
  const prev = lv.slice(-2 * n, -n)
  if (prev.length < 3) return { recent, before: null, change: null, text: `Map level: ${recent} average over your last ${Math.min(n, lv.length)} maps` }
  const before = r1(avg(prev))
  const change = r1(recent - before)
  const how = Math.abs(change) < 0.5 ? 'holding steady' : change > 0 ? `up ${change}` : `down ${Math.abs(change)}`
  return { recent, before, change, text: `Map level: ${recent} over your last ${Math.min(n, lv.length)} maps, ${how} from ${before}` }
}

export interface DeathCost { withDeath: number, without: number, maps: { withDeath: number, without: number } }

// costPerMap: the map cost in the same currency as loot. Needs 3 priced maps each way.
export function deathCost (runs: StatRun[], costPerMap: number): DeathCost | null {
  const priced = runs.filter(r => r.ms > 60_000 && typeof r.loot === 'number')
  const rate = (list: StatRun[]) => {
    const ms = list.reduce((a, r) => a + r.ms, 0)
    const profit = list.reduce((a, r) => a + (r.loot ?? 0) - costPerMap, 0)
    return profit / (ms / 3600_000)
  }
  const died = priced.filter(r => r.deaths > 0)
  const clean = priced.filter(r => r.deaths === 0)
  if (died.length < 3 || clean.length < 3) return null
  return { withDeath: rate(died), without: rate(clean), maps: { withDeath: died.length, without: clean.length } }
}

// 100 ideas #28: maps in a row without dying (finished maps), now and best this session
export function deathFreeStreak (runs: StatRun[]): { now: number, best: number } {
  let now = 0
  let best = 0
  for (const r of runs) {
    if (!(r.ms > 0)) continue
    if (r.deaths > 0) now = 0
    else { now++; best = Math.max(best, now) }
  }
  return { now, best }
}

// 100 ideas #23: profit of each finished map you added loot to (loot minus the map cost),
// oldest first, for a small line in This session. Needs 3 maps.
export function profitPerMap (runs: StatRun[], costPerMap: number): number[] | null {
  const p = runs.filter(r => r.ms > 0 && typeof r.loot === 'number').map(r => (r.loot ?? 0) - costPerMap)
  return p.length >= 3 ? p : null
}

// points for an SVG polyline in a w × h box (0,0 top left); a flat line sits in the middle
export function sparkPoints (values: number[], w: number, h: number): string {
  if (values.length < 2) return ''
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo
  return values.map((v, i) => {
    const x = (i / (values.length - 1)) * w
    const y = span > 0 ? h - ((v - lo) / span) * h : h / 2
    return `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`
  }).join(' ')
}

// 100 ideas #18: where this session's time went, in four parts: maps, hideout and
// town, loading screens (count × the average of the last ones) and the rest
// (campaign zones, lab, delve…). From the area times This session already keeps.
const TOWNS = /hideout|encampment|lioneye's watch|highgate|overseer's tower|oriath|kingsmarch|rogue harbour|karui shores|ardura caravan|the refuge|sanctum of the ancients/i
export interface TimeSplit { maps: number, town: number, loading: number, other: number }
export function timeSplit (zones: Record<string, number>, mapMs: number, loads: readonly number[], loadCount: number): TimeSplit | null {
  let town = 0
  let all = 0
  for (const [name, ms] of Object.entries(zones)) {
    if (!(ms > 0)) continue
    all += ms
    if (TOWNS.test(name)) town += ms
  }
  const avgLoad = loads.length ? loads.reduce((a, b) => a + b, 0) / loads.length : 0
  const loading = Math.round(avgLoad * 1000 * Math.max(0, loadCount))
  const maps = Math.max(0, mapMs)
  const other = Math.max(0, all - town - maps)
  return maps + town + loading + other > 60_000 ? { maps, town, loading, other } : null
}

// 100 ideas #22: this session against your last few (maps per hour, profit per hour,
// deaths per hour). Time is the session's length; needs 20 minutes and one map now,
// and one earlier session with a map.
export interface SessionRate { maps: number, profit: number, deaths: number }
export interface SessionLike { start: number, end: number, maps: number, loot: number, cost: number, deaths: number }
export function sessionRate (s: SessionLike): SessionRate | null {
  const h = (s.end - s.start) / 3600_000
  if (!(h >= 1 / 3) || s.maps < 1) return null
  return { maps: s.maps / h, profit: (s.loot - s.cost) / h, deaths: s.deaths / h }
}
export function compareSessions (now: SessionLike, past: readonly SessionLike[]): { now: SessionRate, avg: SessionRate, n: number } | null {
  const cur = sessionRate(now)
  const rates = past.map(sessionRate).filter((r): r is SessionRate => r != null)
  if (!cur || !rates.length) return null
  const avg = (k: keyof SessionRate) => rates.reduce((a, r) => a + r[k], 0) / rates.length
  return { now: cur, avg: { maps: avg('maps'), profit: avg('profit'), deaths: avg('deaths') }, n: rates.length }
}
