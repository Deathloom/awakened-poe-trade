// Deathloom fork (22 Dec ideas, #26): exchange ratios you typed (exchange-history.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const x = await import('./.build/exchange-history.mjs')
const H = 3600_000

test('points per item; a quick correction replaces the last one', () => {
  let h = x.addPoint({}, 'ITEM|Divine Orb|', 150, 0)
  h = x.addPoint(h, 'ITEM|Divine Orb|', 155, 10 * 60_000)
  assert.deepEqual(h['ITEM|Divine Orb|'], [{ each: 155, at: 10 * 60_000 }])
  h = x.addPoint(h, 'ITEM|Divine Orb|', 160, 2 * H)
  assert.equal(h['ITEM|Divine Orb|'].length, 2)
  assert.deepEqual(x.addPoint(h, 'k', 0, 3 * H), h)
  assert.deepEqual(x.addPoint(h, '__proto__', 5, 3 * H), h)
})

test('newest 10 per item, 100 items, junk dropped when read', () => {
  let h = {}
  for (let i = 0; i < 12; i++) h = x.addPoint(h, 'a', i + 1, i * H)
  assert.equal(h.a.length, 10)
  assert.equal(h.a[0].each, 3)
  for (let i = 0; i < 105; i++) h = x.addPoint(h, `k${i}`, 1, (20 + i) * H)
  assert.equal(Object.keys(h).length, 100)
  assert.deepEqual(x.parseHistory('{"a":[{"each":2,"at":1},{"each":-1,"at":2},null],"b":"x"}'), { a: [{ each: 2, at: 1 }] })
})

test('history line: earlier points newest first, change since the first', () => {
  assert.equal(x.historyLine([{ each: 10, at: 1 }]), null)
  const l = x.historyLine([{ each: 10, at: 1 }, { each: 11, at: 2 }, { each: 12, at: 3 }])
  assert.deepEqual(l.earlier.map(p => p.each), [11, 10])
  assert.equal(l.changePct, 20)
})
