import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hideoutNews, hasNews, nextSnap, dueToShow, isHideoutArea, parseSnap, introNews, GAP_MS, BASELINE_MS } from './.build/hideout-news.mjs'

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

test('a slow slide over several visits adds up: the baseline stays until a card is shown', () => {
  let snap = nextSnap([[e('a', 100)]], null, 0)
  // three visits, 7% down each time: no single step reaches 15%
  for (const [i, p] of [[1, 93], [2, 87], [3, 81]]) {
    const n = hideoutNews([e('a', p)], [], snap)
    if (i < 3) assert.equal(hasNews(n), false)
    else assert.deepEqual(n.drops.map(m => [m.from, m.to]), [[100, 81]])
    snap = nextSnap([[e('a', p), e('new', 5)]], snap, i * 1000, hasNews(n))
    if (i < 3) assert.deepEqual(snap.prices, { a: 100, new: 5 })
  }
  // after the card the baseline restarts at today's price
  assert.deepEqual(snap.prices, { a: 81, new: 5 })
})

test('a baseline older than a week is replaced', () => {
  const old = { at: 0, prices: { a: 100 } }
  assert.deepEqual(nextSnap([[e('a', 90)]], old, BASELINE_MS - 1, false).prices, { a: 100 })
  assert.deepEqual(nextSnap([[e('a', 90)]], old, BASELINE_MS, false), { at: BASELINE_MS, prices: { a: 90 } })
})

test('first-visit card says how many items it watches', () => {
  assert.deepEqual(introNews(3), { drops: [], cheaper: [], intro: { watched: 3 } })
  assert.equal(hasNews(introNews(0)), false)
})
