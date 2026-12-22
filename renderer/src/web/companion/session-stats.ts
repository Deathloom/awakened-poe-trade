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
