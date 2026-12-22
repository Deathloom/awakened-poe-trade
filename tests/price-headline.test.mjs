// Deathloom fork (17 Dec 2026): plain price line on every price check (price-headline.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const h = await import('./.build/price-headline.mjs')

const o = (pay, get, isMine = false) => ({ exchangeAmount: pay, itemAmount: get, isMine })

test('bulk: middle of the cheapest five, in words, own listings left out', () => {
  const r = h.bulkHeadline([o(1, 1), o(1, 1), o(2, 1), o(1, 1), o(1, 1, true), o(3, 1), o(9, 1), undefined], 'chaos')
  assert.equal(r.text, 'About 1 chaos each')
  assert.match(r.detail, /5 cheapest sellers who take chaos/)
  assert.match(r.detail, /1 to 3 chaos each/)
  assert.equal(r.currency, 'chaos')
})

test('bulk: cheap items also say how many you get for one', () => {
  const r = h.bulkHeadline([o(1, 24), o(1, 20), o(1, 25)], 'exalted')
  assert.equal(r.text, 'About 0.042 exalted each (about 24 for 1 exalted)')
})

test('bulk: no sellers, no line; a single seller is named as such', () => {
  assert.equal(h.bulkHeadline([undefined, o(1, 1, true)], 'divine'), null)
  assert.match(h.bulkHeadline([o(2, 1)], 'divine').detail, /^Price of the only seller who takes divine\.$/)
})

test('listings: middle value in words, in divine once it reaches one', () => {
  const r = h.listingHeadline({ low: 8, mid: 12.4, high: 15, count: 10 }, 200, 'chaos')
  assert.equal(r.text, 'About 12 chaos')
  assert.match(r.detail, /10 cheapest listings.*8 to 15 chaos/)
  const d = h.listingHeadline({ low: 300, mid: 400, high: 500, count: 6 }, 200, 'exalted')
  assert.equal(d.text, 'About 2 divine')
  assert.equal(d.currency, 'divine')
  assert.equal(h.listingHeadline(null, 200, 'chaos'), null)
})

test('amounts read cleanly', () => {
  assert.equal(h.fmtAmount(1240), '1,240')
  assert.equal(h.fmtAmount(1.25), '1.3')
  assert.equal(h.fmtAmount(1), '1')
  assert.equal(h.fmtAmount(0.0417), '0.042')
  assert.equal(h.currencyWord('ex'), 'exalted')
})

// 22 Dec ideas #2: price ladder for selling
test('sell ladder: quick just under the cheapest, fair middle, patient top; divine once it reaches one', () => {
  const l = h.sellLadder({ low: 10, mid: 14, high: 20, count: 10 }, 200, 'chaos')
  assert.deepEqual(l.map(s => s.label), ['Quick sale', 'Fair', 'Patient'])
  assert.deepEqual(l.map(s => s.note), ['~price 10 chaos', '~price 14 chaos', '~price 20 chaos'])
  const d = h.sellLadder({ low: 300, mid: 420, high: 500, count: 6 }, 200, 'exalted')
  assert.equal(d[1].note, '~price 2.1 divine')
  assert.equal(h.sellLadder({ low: 1, mid: 1, high: 1, count: 2 }, 200, 'chaos').length, 0)
  assert.equal(h.sellLadder(null, 200, 'chaos').length, 0)
})
