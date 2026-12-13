// Deathloom fork (backlog #32): league compare
import test from 'node:test'
import assert from 'node:assert/strict'
const lc = await import('./.build/league-compare.mjs')

const DAY = 86400000
const t0 = Date.parse('2026-01-01T00:00:00Z')
const series = (start, rates) => rates.map((rate, i) => ({ timestamp: new Date(start + i * DAY).toISOString(), rate }))

test('isChallengeLeague and pastLeaguesFrom', () => {
  for (const n of ['Hardcore Mirage', 'SSF Keepers', 'HC SSF R Covens', 'Ruthless Covens', 'Grim Fates (PL88795)', 'Standard', 'Exilecon 2026 PoE1 Qualifier #1']) assert.equal(lc.isChallengeLeague(n), false, n)
  assert.equal(lc.isChallengeLeague('Mirage'), true)
  const idx = { oldEconomyLeagues: [{ name: 'Allflame' }, { name: 'Hardcore Allflame' }], oldBuildLeagues: [{ name: 'Ancestors' }, { name: 'SSF Mirage' }, { name: 3 }] }
  assert.deepEqual(lc.pastLeaguesFrom(idx, 'Covens', ['Mirage', 'Allflame']), ['Allflame', 'Ancestors', 'Mirage'])
  assert.deepEqual(lc.pastLeaguesFrom(null, 'Mirage', ['Mirage', 'Keepers']), ['Keepers'])
})

test('historyOf: the unit pair, oldest first, junk dropped', () => {
  const json = { pairs: [{ id: 'divine', history: [] }, { id: 'chaos', history: [...series(t0, [3, 2, 1]).reverse(), { timestamp: 'x', rate: 1 }, { timestamp: new Date(t0).toISOString(), rate: -1 }] }] }
  const h = lc.historyOf(json, 'chaos')
  assert.deepEqual(h.map(p => p.rate), [3, 2, 1])
  assert.deepEqual(lc.historyOf(json, 'exalted'), [])
  assert.deepEqual(lc.historyOf(null, 'chaos'), [])
})

test('onDay, leagueDay, compareLeagues, weekHint', () => {
  const pts = (start, rates) => lc.historyOf({ pairs: [{ id: 'chaos', history: series(start, rates) }] }, 'chaos')
  const cur = pts(t0 + 400 * DAY, [10, 11, 12])
  assert.equal(lc.leagueDay(cur, t0 + 402 * DAY + 3600000), 2)
  const a = pts(t0, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  assert.equal(lc.onDay(a, 0), 1)
  assert.equal(lc.onDay(a, 2), 3)
  assert.equal(lc.onDay(a, 11), 12)
  assert.equal(lc.onDay(a, 12), null)
  const b = pts(t0 + 100 * DAY, [5, 5, 5, 5])
  const c = pts(t0 + 200 * DAY, [10, 10, 10, 10, 10, 10, 10, 10, 10, 13])
  const r = lc.compareLeagues({ league: 'Now', points: cur }, [{ league: 'A', points: a }, { league: 'B', points: b }, { league: 'C', points: c }, { league: 'E', points: [] }], t0 + 402 * DAY)
  assert.equal(r.day, 2)
  assert.equal(r.now, 12)
  assert.deepEqual(r.rows.map(x => [x.league, x.day, x.week, x.end, x.days]), [['A', 3, 10, 12, 12], ['B', 5, null, 5, 4], ['C', 10, 13, 13, 10]])
  assert.equal(Math.round(r.rows[0].weekPct), 233)
  assert.match(lc.weekHint(r.rows), /usually rose .* \(2 of 2/)
  assert.equal(lc.weekHint(r.rows.slice(0, 1)), null)
})
