// Deathloom fork (W1): instant poe.ninja card logic.
import test from 'node:test'
import assert from 'node:assert/strict'

const { priceText, totalText, weekChange, fakeCheck, sparkPath, cardRect } = await import('./.build/instant-card.mjs')

test('instant card: price text in chaos, per-chaos and divines', () => {
  assert.deepEqual(priceText(34, 'chaos', 180), { main: '34 c', sub: '5.3 per div' })
  assert.deepEqual(priceText(1 / 281, 'chaos', 180), { main: '281 per c', sub: '50,580 per div' })
  assert.deepEqual(priceText(400, 'chaos', 200), { main: '2 div', sub: '= 400 c' })
  assert.equal(priceText(190, 'chaos', 200).main, '0.95 div')
  assert.deepEqual(priceText(3, 'exalted', undefined), { main: '3 ex', sub: null })
  assert.equal(priceText(0, 'chaos', 200).main, '0 c')
})

test('instant card: stack totals never read per-chaos', () => {
  assert.equal(totalText(49, 1 / 30, 'chaos', 200), '1.6 c')
  assert.equal(totalText(20, 50, 'exalted', 400), '2.5 div')
  assert.equal(totalText(10, 3, 'chaos', 200), '30 c')
})

test('instant card: 7-day change from poe.ninja line', () => {
  assert.equal(weekChange([0, null]), null)
  const c = weekChange([0, 5, null, 10, 20, 30, 50])
  assert.equal(Math.round(c.percent), 50)
  assert.equal(c.points.length, 6)
  assert.equal(Math.round(weekChange([10, 0, -10]).percent), -18)
})

test('instant card: fake price check', () => {
  assert.equal(fakeCheck([0, 2, 1, 3, 2, 4, 5]).suspicious, false)
  // a normal item jumping 6x in a day
  const big = fakeCheck([0, 1, 0, 2, 1, 0, 500])
  assert.equal(big.suspicious, true)
  assert.match(big.reason, /jumped 6× since the day before/)
  // thin trading: 3 days without a price, then 3.5x
  assert.equal(fakeCheck([0, null, null, null, 0, 0, 250]).suspicious, true)
  // the same jump on a well-traded item is not flagged
  assert.equal(fakeCheck([0, 0, 0, 0, 0, 0, 250]).suspicious, false)
  // a crash is not flagged; one point is too little to judge
  assert.equal(fakeCheck([0, 0, 0, 0, 0, 0, -90]).suspicious, false)
  assert.equal(fakeCheck([null, null, null, null, null, null, 0]).suspicious, false)
})

test('instant card: sparkline path and placement', () => {
  assert.equal(sparkPath([1], 10, 10), '')
  assert.equal(sparkPath([1, 2], 10, 10), 'M0.0,10.0 L10.0,0.0')
  const view = { width: 1000, height: 600 }
  const size = { width: 200, height: 150 }
  assert.deepEqual(cardRect({ x: 100, y: 300 }, view, size, 20), { x: 120, y: 250, width: 200, height: 150 })
  // near the right edge it goes left of the pointer
  assert.equal(cardRect({ x: 900, y: 300 }, view, size, 20).x, 680)
  // kept on screen
  assert.equal(cardRect({ x: 100, y: 590 }, view, size, 20).y, 450)
  assert.equal(cardRect({ x: 100, y: 10 }, view, size, 20).y, 0)
})
