// Deathloom fork (22 Dec ideas, #10): juice return curve (market-tools.ts juiceCurve)
import test from 'node:test'
import assert from 'node:assert/strict'
const t = await import('./.build/market-tools.mjs')
const run = (cost, loot, min = 6) => ({ id: `${cost}-${loot}-${Math.random()}`, strategy: 's', mechanics: [], loot, cost, ms: min * 60_000, at: 1 })

test('needs 12 runs and more than one cost', () => {
  assert.deepEqual(t.juiceCurve(Array(11).fill(0).map(() => run(10, 50))), [])
  assert.deepEqual(t.juiceCurve(Array(20).fill(0).map(() => run(10, 50))), [])
})

test('groups by cost per map, same cost never split, profit per hour each', () => {
  const runs = [
    ...Array(6).fill(0).map(() => run(0, 30)),
    ...Array(6).fill(0).map(() => run(20, 80)),
    ...Array(6).fill(0).map(() => run(60, 90))
  ]
  const c = t.juiceCurve(runs)
  assert.ok(c.length >= 2)
  for (const step of c) assert.ok(step.from <= step.to)
  assert.equal(c.reduce((a, s) => a + s.maps, 0), 18)
  const cheap = c[0]
  assert.equal(cheap.from, 0)
  assert.equal(Math.round(cheap.perHour), 300)
  // the 20-cost group earns most per hour (60 profit per 6 minutes)
  const best = c.reduce((b, s) => s.perHour > b.perHour ? s : b)
  assert.equal(best.from, 20)
})
