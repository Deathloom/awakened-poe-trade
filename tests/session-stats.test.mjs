// Deathloom fork (22 Dec ideas, #11 / #16): map level trend and what deaths cost (session-stats.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const s = await import('./.build/session-stats.mjs')
const run = (level, extra = {}) => ({ level, ms: 300_000, deaths: 0, ...extra })

test('level trend needs 3 maps, compares the last 10 with the 10 before', () => {
  assert.equal(s.levelTrend([run(83), run(83)]), null)
  assert.match(s.levelTrend([run(80), run(81), run(82)]).text, /^Map level: 81 average over your last 3 maps$/)
  const t = s.levelTrend([...Array(10).fill(0).map(() => run(83)), ...Array(10).fill(0).map(() => run(81))])
  assert.equal(t.change, -2)
  assert.match(t.text, /81 over your last 10 maps, down 2 from 83/)
  const steady = s.levelTrend([...Array(10).fill(0).map(() => run(82)), ...Array(10).fill(0).map(() => run(82.2))])
  assert.match(steady.text, /holding steady/)
  // maps not finished (0 ms) don't count
  assert.equal(s.levelTrend([run(80, { ms: 0 }), run(80), run(80)]), null)
})

test('death cost: profit per hour with and without a death, 3 priced maps each', () => {
  const runs = [
    ...[1, 2, 3].map(() => run(83, { loot: 100, ms: 3600_000 / 4 })),
    ...[1, 2, 3].map(() => run(83, { loot: 40, deaths: 1, ms: 3600_000 / 2 }))
  ]
  const d = s.deathCost(runs, 10)
  assert.equal(Math.round(d.without), 360)
  assert.equal(Math.round(d.withDeath), 60)
  assert.deepEqual(d.maps, { withDeath: 3, without: 3 })
  assert.equal(s.deathCost(runs.slice(0, 5), 10), null)
  assert.equal(s.deathCost(runs.map(r => ({ ...r, loot: undefined })), 10), null)
})

test('100 ideas #18: time split', async () => {
  const ss = await import('./.build/session-stats.mjs')
  const M = 60_000
  const t = ss.timeSplit({ 'Your Hideout': 10 * M, 'Strand': 20 * M, 'Dunes': 10 * M, 'The Coast': 5 * M, Kingsmarch: 2 * M }, 30 * M, [2, 4], 30)
  assert.deepEqual(t, { maps: 30 * M, town: 12 * M, loading: 90_000, other: 5 * M })
  assert.equal(ss.timeSplit({}, 0, [], 0), null, 'nothing yet')
})

test('100 ideas #22: this session against the last few', async () => {
  const ss = await import('./.build/session-stats.mjs')
  const H = 3600_000
  const now = { start: 0, end: 2 * H, maps: 20, loot: 1200, cost: 200, deaths: 2 }
  const past = [{ start: 0, end: H, maps: 8, loot: 400, cost: 80, deaths: 0 }, { start: 0, end: 10 * 60_000, maps: 3, loot: 0, cost: 0, deaths: 0 }, { start: 0, end: 2 * H, maps: 12, loot: 800, cost: 120, deaths: 4 }]
  const c = ss.compareSessions(now, past)
  assert.equal(c.n, 2, 'a session under 20 minutes is left out')
  assert.deepEqual(c.now, { maps: 10, profit: 500, deaths: 1 })
  assert.deepEqual(c.avg, { maps: 7, profit: 330, deaths: 1 })
  assert.equal(ss.compareSessions({ ...now, maps: 0 }, past), null)
  assert.equal(ss.compareSessions(now, []), null)
})
