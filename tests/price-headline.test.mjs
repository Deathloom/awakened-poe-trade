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
  assert.equal(h.listingHeadline({ low: 300, mid: 400, high: 500, count: 6 }, 200, 'chaos').divs, 2, '100 ideas #14: the middle price in divines')
  assert.equal(h.listingHeadline({ low: 3, mid: 4, high: 5, count: 6 }, undefined, 'chaos').divs, undefined)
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
  assert.deepEqual(l.map(s => s.note), ['~price 9 chaos', '~price 14 chaos', '~price 20 chaos'], 'quick sale rounds down, under the cheapest')
  const d = h.sellLadder({ low: 300, mid: 420, high: 500, count: 6 }, 200, 'exalted')
  assert.equal(d[1].note, '~price 2 divine', 'divines from 2 go in halves')
  assert.equal(h.sellLadder({ low: 1, mid: 1, high: 1, count: 2 }, 200, 'chaos').length, 0)
  assert.equal(h.sellLadder(null, 200, 'chaos').length, 0)
})

// 100 ideas #11: clean list prices
test('clean list price: numbers buyers search for, quick down, patient up', () => {
  assert.equal(h.cleanListPrice(137, false, 'near'), 135)
  assert.equal(h.cleanListPrice(137, false, 'down'), 135)
  assert.equal(h.cleanListPrice(137, false, 'up'), 140)
  assert.equal(h.cleanListPrice(243, false, 'near'), 240)
  assert.equal(h.cleanListPrice(17.6, false, 'near'), 18)
  // 100 ideas L1: under 1 chaos (or exalted) goes in tenths, so a quick sale stays under the cheapest
  assert.equal(h.cleanListPrice(0.4, false, 'down'), 0.4)
  assert.equal(h.cleanListPrice(0.36, false, 'down'), 0.3)
  assert.equal(h.cleanListPrice(0.04, false, 'down'), 0.1, 'never under 0.1')
  assert.equal(h.cleanListPrice(1.3, true, 'down'), 1.3, 'tenths under 2 divine (no float slip)')
  assert.equal(h.cleanListPrice(4.3, true, 'near'), 4.5)
  assert.equal(h.cleanListPrice(4.3, true, 'down'), 4)
})

test('sell ladder under 1 chaos (L1): the quick sale is never above the cheapest listing', () => {
  const steps = h.sellLadder({ low: 0.4, mid: 0.5, high: 0.7, count: 8 }, 150, 'chaos')
  assert.deepEqual(steps.map(x => x.note), ['~price 0.3 chaos', '~price 0.5 chaos', '~price 0.7 chaos'])
})

test('second opinion (C10): one line only when poe.ninja and the listings differ by half or more', () => {
  assert.equal(h.secondOpinion(10, 12), null)
  assert.equal(h.secondOpinion(10, undefined), null)
  assert.match(h.secondOpinion(4, 12), /^poe\.ninja says about 12 divine\. The listings ask far less/)
  assert.match(h.secondOpinion(30, 12), /far more/)
  assert.match(h.secondOpinion(0.1, 0.5), /under 1 divine/)
})
