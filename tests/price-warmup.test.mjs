// Deathloom fork (backlog #44): price cache warm-up after start
import test from 'node:test'
import assert from 'node:assert/strict'

const w = await import('./.build/price-warmup.mjs')
const DAY = 24 * 60 * 60 * 1000

test('price warm-up: stored per game, read safely', () => {
  assert.deepEqual(w.parseWarmup(null), {})
  assert.deepEqual(w.parseWarmup('not json'), {})
  assert.deepEqual(w.parseWarmup('{"poe1":5,"poe2":"x","other":3}'), { poe1: 5 })
  assert.deepEqual(w.parseWarmup('{"poe1":-1,"poe2":1e400}'), {})
})

test('price warm-up: a check is noted at most once a minute', () => {
  const s = w.noteCheck({}, 'poe2', 1000)
  assert.deepEqual(s, { poe2: 1000 })
  assert.equal(w.noteCheck(s, 'poe2', 1000 + 30_000), null)
  assert.deepEqual(w.noteCheck(s, 'poe2', 1000 + 60_000), { poe2: 61000 })
  // the other game is kept
  assert.deepEqual(w.noteCheck({ poe1: 7 }, 'poe2', 10 * DAY), { poe1: 7, poe2: 10 * DAY })
})

test('price warm-up: only when this game\'s price check was used in the last two weeks', () => {
  const now = 100 * DAY
  assert.equal(w.shouldWarm({}, 'poe1', now), false)
  assert.equal(w.shouldWarm({ poe1: now - 13 * DAY }, 'poe1', now), true)
  assert.equal(w.shouldWarm({ poe1: now - 15 * DAY }, 'poe1', now), false)
  assert.equal(w.shouldWarm({ poe1: now - DAY }, 'poe2', now), false)
  // clock moved back: still recent
  assert.equal(w.shouldWarm({ poe2: now + DAY }, 'poe2', now), true)
})
