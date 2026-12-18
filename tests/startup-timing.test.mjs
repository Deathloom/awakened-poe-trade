import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addStartup, parseStartups, summariseStartups, recordStartup, readStartups, STARTUP_SLOW_MS } from './.build/startup-timing.mjs'

test('startup timing keeps the newest starts and skips bad values', () => {
  let list = []
  for (let i = 0; i < 25; i++) list = addStartup(list, { ms: 1000 + i, at: i })
  assert.equal(list.length, 20)
  assert.equal(list[0].ms, 1005)
  assert.equal(addStartup(list, { ms: NaN, at: 1 }).length, 20)
  assert.equal(addStartup([], { ms: -5, at: 1 }).length, 0)
  assert.deepEqual(parseStartups('not json'), [])
  assert.deepEqual(parseStartups('[{"ms":1,"at":2},{"x":1}]'), [{ ms: 1, at: 2 }])
})

test('startup summary gives last, middle and slowest', () => {
  assert.equal(summariseStartups([]), null)
  const s = summariseStartups([{ ms: 3000, at: 1 }, { ms: 1000, at: 2 }, { ms: 2000, at: 3 }, { ms: 4000, at: 4 }])
  assert.deepEqual(s, { count: 4, last: 4000, median: 2500, slowest: 4000, slow: false })
  assert.equal(summariseStartups([{ ms: STARTUP_SLOW_MS + 1, at: 1 }]).slow, true)
})

test('startup record round-trips through storage', () => {
  const m = new Map()
  const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
  recordStartup(1234.6, store)
  recordStartup(2000, store)
  assert.deepEqual(readStartups(store).map((s) => s.ms), [1235, 2000])
})
