// Deathloom fork (100 ideas #16, #19, #20, #23, #28, #29): your maps and session lines.
import test from 'node:test'
import assert from 'node:assert/strict'

const y = await import('./.build/your-maps.mjs')
const ss = await import('./.build/session-stats.mjs')
const mt = await import('./.build/market-tools.mjs')

const M = 60_000
const run = (name, ms, loot, cost = 10, level = 80) => ({ id: `${name}-${ms}-${loot}`, strategy: 's', mechanics: [], loot, cost, ms, at: 1, name, level })

test('your maps: per name, time and profit per hour, best and worst five, favourites', () => {
  const runs = [
    run('Strand', 4 * M, 70), run('Strand', 6 * M, 50), run('Strand', 5 * M, 60),
    run('Dunes', 10 * M, 20), run('Dunes', 10 * M, 10), run('Dunes', 10 * M, 0, 10, 83),
    run('Cemetery', 3 * M, 40),
    { id: 'old', strategy: 's', mechanics: [], loot: 999, cost: 0, ms: M, at: 0 }
  ]
  const rows = y.yourMaps(runs, ['Dunes'])
  assert.deepEqual(rows.map(r => r.name), ['Strand', 'Cemetery', 'Dunes'], 'best per hour first (a tie: more runs first); runs with no name left out')
  const strand = rows.find(r => r.name === 'Strand')
  assert.equal(strand.runs, 3); assert.equal(strand.avgMs, 5 * M); assert.equal(strand.bestMs, 4 * M)
  assert.equal(Math.round(strand.perHour), 600, '150 profit in 15 minutes')
  assert.equal(rows.find(r => r.name === 'Dunes').fav, true)
  assert.equal(rows.find(r => r.name === 'Dunes').level, 83)
  const bw = y.bestAndWorst(rows)
  assert.deepEqual(bw.best.map(r => r.name), ['Strand', 'Dunes'], `only names with ${y.FEW_RUNS} runs`)
  assert.deepEqual(bw.worst, [])
  assert.equal(y.highestLevel(runs), 83)
  assert.deepEqual(y.toggleFav(['A'], 'B'), ['A', 'B']); assert.deepEqual(y.toggleFav(['A', 'B'], 'A'), ['B'])
  assert.deepEqual(y.parseFavs('["A"," A ",5,""]'), ['A'])
})

test('runs keep the map name and level from This session', () => {
  const r = mt.runsFromSession([{ seed: 's', code: 'c', start: 1, ms: M, mechanics: [], loot: 5, name: 'Strand', level: 81 }, { seed: 't', code: 'c', start: 2, ms: M, mechanics: [], loot: 5 }], 3)
  assert.equal(r[0].name, 'Strand'); assert.equal(r[0].level, 81)
  assert.ok(!('name' in r[1]), 'no name: none written')
})

test('session: death-free streak, profit per map line', () => {
  const s = (deaths, loot) => ({ level: 80, ms: M, deaths, loot })
  assert.deepEqual(ss.deathFreeStreak([s(0), s(0), s(1), s(0), s(0), s(0), s(2), s(0)]), { now: 1, best: 3 })
  assert.deepEqual(ss.deathFreeStreak([]), { now: 0, best: 0 })
  assert.equal(ss.profitPerMap([s(0, 10), s(0, 20)], 5), null, 'needs 3 maps with loot')
  assert.deepEqual(ss.profitPerMap([s(0, 10), s(0), s(0, 20), s(0, 2)], 5), [5, 15, -3])
  assert.equal(ss.sparkPoints([0, 10, 5], 100, 10), '0,10 50,0 100,5')
  assert.equal(ss.sparkPoints([3, 3], 10, 10), '0,5 10,5', 'flat: middle')
  assert.equal(ss.sparkPoints([1], 10, 10), '')
})
