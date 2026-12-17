import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hideoutNews, hasNews, nextSnap, dueToShow, isHideoutArea, parseSnap, GAP_MS } from './.build/hideout-news.mjs'

const e = (key, price) => ({ key, label: key, price })

test('flags drops of 15% or more on both lists', () => {
  const snap = { at: 1, prices: { a: 100, b: 100, c: 100, d: 50 } }
  const n = hideoutNews([e('a', 80), e('b', 90), e('x', 5)], [e('c', 60), e('d', 55)], snap)
  assert.deepEqual(n.drops.map(m => m.key), ['a'])
  assert.deepEqual(n.cheaper.map(m => m.key), ['c'])
  assert.equal(Math.round(n.cheaper[0].pct), -40)
  assert.ok(hasNews(n))
})

test('no snapshot yet: no news, and the next snapshot keeps old prices for unpriced rows', () => {
  assert.equal(hasNews(hideoutNews([e('a', 1)], [], null)), false)
  const s = nextSnap([[e('a', 10), e('b', null)]], { at: 0, prices: { b: 7 } }, 5)
  assert.deepEqual(s, { at: 5, prices: { a: 10, b: 7 } })
})

test('gap, area and parsing', () => {
  assert.equal(dueToShow(0, GAP_MS), true)
  assert.equal(dueToShow(1000, 1000 + GAP_MS - 1), false)
  assert.equal(isHideoutArea('HideoutVilla'), true)
  assert.equal(isHideoutArea('MapWorldsStrand'), false)
  assert.deepEqual(parseSnap('{"at":3,"prices":{"a":2,"b":"x","c":0}}'), { at: 3, prices: { a: 2 } })
  assert.equal(parseSnap('nope'), null)
})
