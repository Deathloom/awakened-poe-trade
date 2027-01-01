// Deathloom fork (W2): price check listing quality (sort by value, bait, spread, chips).
import test from 'node:test'
import assert from 'node:assert/strict'
const lq = await import('./.build/listing-quality.mjs')

const RATE = 200 // chaos per divine
const L = (id, amount, currency = 'chaos', extra = {}) =>
  ({ id, accountName: 'acc' + id, priceAmount: amount, priceCurrency: currency, instant: true, ...extra })
const valueOf = (l) => l.priceCurrency === 'chaos' ? l.priceAmount
  : l.priceCurrency === 'divine' ? l.priceAmount * RATE
    : null

test('listing quality: sort by real value, unvalued keep site order at the end', () => {
  const items = [L('a', 1, 'divine'), L('b', 150), L('x', 3, 'mirror'), L('c', 120), L('y', 1, 'mirror')]
  assert.deepEqual(lq.sortByValue(items, valueOf).map(l => l.id), ['c', 'b', 'a', 'x', 'y'])
})

test('listing quality: bait far under the next listings is peeled from the bottom', () => {
  const items = [L('b1', 1), L('b2', 2), L('r1', 50), L('r2', 55), L('r3', 60), L('r4', 62), L('r5', 70)]
  const bait = lq.findBait(items, valueOf)
  assert.deepEqual([...bait].sort(), ['b1', 'b2'])
  const fair = [L('a', 40), L('b', 50), L('c', 55), L('d', 60)]
  assert.equal(lq.findBait(fair, valueOf).size, 0)
})

test('listing quality: whisper-only listing far under the cheapest instant buyout is bait', () => {
  const items = [L('w', 20, 'chaos', { instant: false }), L('i1', 100), L('i2', 110), L('w2', 90, 'chaos', { instant: false })]
  const bait = lq.findBait(items, valueOf)
  assert.ok(bait.has('w'))
  assert.ok(!bait.has('w2'))
})

test('listing quality: spread skips bait, needs 3 listings', () => {
  const items = [L('b', 1), L('a', 50), L('c', 60), L('d', 1, 'divine')]
  const spread = lq.priceSpread(items, valueOf, new Set(['b']))
  assert.deepEqual(spread, { low: 50, mid: 60, high: 200, count: 3 })
  assert.equal(lq.priceSpread(items.slice(0, 2), valueOf, new Set()), null)
})

test('listing quality: currency chip cycles and filters', () => {
  assert.equal(lq.nextCurrencyView('all'), 'base')
  assert.equal(lq.nextCurrencyView('base'), 'divine')
  assert.equal(lq.nextCurrencyView('divine'), 'all')
  assert.ok(lq.inCurrencyView(L('a', 1, 'exalted'), 'base', 'exalted'))
  assert.ok(!lq.inCurrencyView(L('a', 1, 'chaos'), 'divine', 'chaos'))
  assert.ok(lq.inCurrencyView(L('a', 1, 'mirror'), 'all', 'chaos'))
})

test('listing quality: age tone, repeat sellers, value format', () => {
  const now = Date.parse('2026-11-30T12:00:00Z')
  assert.equal(lq.ageTone('2026-11-30T11:30:00Z', now), 'new')
  assert.equal(lq.ageTone('2026-11-30T01:00:00Z', now), 'day')
  assert.equal(lq.ageTone('2026-11-26T12:00:00Z', now), 'week')
  assert.equal(lq.ageTone('2026-10-01T12:00:00Z', now), 'old')
  assert.equal(lq.ageTone(undefined, now), null)
  assert.deepEqual([...lq.repeatSellers([{ accountName: 'a' }, { accountName: 'b' }, { accountName: 'a' }, undefined, { accountName: 'a' }])], [['a', 3]])
  assert.equal(lq.formatValue(12.34, RATE, 'c'), '12c')
  assert.equal(lq.formatValue(4.56, RATE, 'c'), '4.6c')
  assert.equal(lq.formatValue(290, RATE, 'c'), '1.5 div')
  assert.equal(lq.formatValue(290, undefined, 'ex'), '290ex')
})

// backlog #28: liquidity chip
test('liquidity: thin, few, stale, none', () => {
  const now = Date.parse('2026-12-11T00:00:00Z')
  const ago = (days) => ({ indexedAt: new Date(now - days * 86400000).toISOString() })
  assert.equal(lq.liquidity({ total: 0, items: [], now }), null)
  assert.equal(lq.liquidity({ total: 3, inexact: true, items: [], now }), null)
  const thin = lq.liquidity({ total: 1, items: [], now })
  assert.equal(thin.level, 'thin')
  assert.match(thin.title, /Only 1 listing match/)
  assert.equal(lq.liquidity({ total: 5, items: [], now }).level, 'thin')
  assert.equal(lq.liquidity({ total: 6, items: [], now }).level, 'few')
  assert.equal(lq.liquidity({ total: 15, items: [], now }).level, 'few')
  assert.match(lq.liquidity({ total: 15, offline: true, items: [], now }).title, /Offline sellers/)
  // 16+: only flagged when most dated listings are over a week old
  const old = [ago(10), ago(9), ago(30), ago(8), ago(1)]
  assert.equal(lq.liquidity({ total: 30, items: old, now }).level, 'stale')
  assert.equal(lq.liquidity({ total: 30, items: [ago(10), ago(1), ago(2), ago(3)], now }), null)
  assert.equal(lq.liquidity({ total: 30, items: [ago(10), ago(10), ago(10)], now }), null) // too few dated
  assert.equal(lq.liquidity({ total: 41, items: old, now }), null)
  assert.equal(lq.liquidity({ total: 30, items: [undefined, ...old], now }).level, 'stale')
})

test('price fixer filter: under half the first page\'s median, plus bait; needs 4 valued listings', () => {
  const items = [L('f1', 20), L('f2', 24), L('r1', 50), L('r2', 55), L('r3', 60), L('r4', 62), L('r5', 70), L('d', 1, 'divine')]
  const bait = lq.findBait(items, valueOf)
  const hide = lq.priceFixers(items, valueOf, bait)
  // median of 8 valued: (55 + 60) / 2 = 57.5, half = 28.75
  assert.deepEqual([...hide].sort(), ['f1', 'f2'])
  assert.equal(lq.priceFixers([L('a', 1), L('b', 50), L('c', 60)], valueOf, new Set()).size, 0)
  assert.deepEqual([...lq.priceFixers([L('a', 40), L('b', 50), L('c', 55), L('d', 60)], valueOf, new Set(['x']))], ['x'])
  // only the first page counts: 30 fair listings, one cheap one
  const many = Array.from({ length: 30 }, (_, i) => L('m' + i, 100 + i))
  assert.deepEqual([...lq.priceFixers([L('cheap', 10), ...many], valueOf, new Set())], ['cheap'])
})
