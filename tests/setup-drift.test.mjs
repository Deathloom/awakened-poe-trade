// Deathloom fork (22 Dec ideas, #14): a farming set got dearer or cheaper (market-tools.ts setupDrift)
import test from 'node:test'
import assert from 'node:assert/strict'
const t = await import('./.build/market-tools.mjs')

test('20% or more either way, only when everything is priced', () => {
  assert.deepEqual(t.setupDrift(20, 25, 0), { pct: 25, up: true })
  assert.deepEqual(t.setupDrift(20, 15, 0), { pct: 25, up: false })
  assert.equal(t.setupDrift(20, 23, 0), null)
  assert.equal(t.setupDrift(20, 30, 1), null)
  assert.equal(t.setupDrift(0, 30, 0), null)
})
