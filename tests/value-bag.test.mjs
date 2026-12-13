// Deathloom fork (backlog #30, 12 Dec 2026): Value bag running list and total
import test from 'node:test'
import assert from 'node:assert/strict'

const b = await import('./.build/value-bag.mjs')

const chaos = (key, count, each, name = key) => ({ key, name, icon: null, count, each, unit: 'chaos' })

test('value bag: the same item adds to its row, a new item goes on top', () => {
  let rows = b.addToBag([], chaos('div', 3, 120))
  rows = b.addToBag(rows, chaos('alch', 20, 0.2))
  rows = b.addToBag(rows, chaos('div', 2, 125))
  assert.deepEqual(rows.map(r => [r.key, r.count, r.each]), [['div', 5, 125], ['alch', 20, 0.2]])
  // a row whose new copy has no price keeps the old price
  rows = b.addToBag(rows, chaos('alch', 1, null))
  assert.equal(rows[0].each, 0.2)
  assert.equal(rows[0].count, 21)
  // count is at least 1
  assert.equal(b.addToBag([], chaos('x', 0, 1))[0].count, 1)
})

test('value bag: totals per unit leave unpriced rows out and count them', () => {
  const rows = [chaos('a', 2, 10), chaos('b', 1, null), { ...chaos('c', 4, 5), unit: 'exalted' }]
  const t = b.bagTotals(rows)
  assert.equal(t.length, 2)
  const c = t.find(x => x.unit === 'chaos')
  assert.deepEqual([c.small, c.items, c.unpriced], [20, 3, 1])
  const ex = t.find(x => x.unit === 'exalted')
  assert.deepEqual([ex.small, ex.items, ex.unpriced], [20, 4, 0])
  assert.deepEqual(b.bagTotals([]), [])
})

test('value bag: edit count and price, remove a row', () => {
  let rows = [chaos('a', 2, 10), chaos('b', 1, null)]
  rows = b.setBagPrice(rows, 'b', 7)
  assert.equal(rows[1].each, 7)
  rows = b.setBagPrice(rows, 'b', -1)
  assert.equal(rows[1].each, null)
  rows = b.setBagCount(rows, 'a', 6)
  assert.equal(rows[0].count, 6)
  rows = b.setBagCount(rows, 'a', 0)
  assert.deepEqual(rows.map(r => r.key), ['b'])
  assert.deepEqual(b.removeFromBag(rows, 'b'), [])
})

test('value bag: copied text and typed prices', () => {
  const text = b.bagText([chaos('d', 2, 150, 'Divine Orb'), chaos('r', 1, null, 'Gale Shell')], 150)
  assert.match(text, /^Value bag \(3 items\): 2 div \(1 without a price\)/)
  assert.match(text, /2× Divine Orb: 2 div/)
  assert.match(text, /Gale Shell: no price/)
  assert.equal(b.bagText([], 150), 'Value bag: empty')
  assert.equal(b.parsePriceInput(' 12 c'), 12)
  assert.equal(b.parsePriceInput('1,200'), 1200)
  assert.equal(b.parsePriceInput('0.5ex'), 0.5)
  assert.equal(b.parsePriceInput(''), null)
  assert.equal(b.parsePriceInput('abc'), null)
  assert.equal(b.parsePriceInput('0'), null)
})

test('value bag: text keys tell two rares apart and repeat for the same text', () => {
  assert.equal(b.textKey('Rarity: Rare\nA\nB'), b.textKey('Rarity: Rare\nA\nB'))
  assert.notEqual(b.textKey('Rarity: Rare\nA\nB'), b.textKey('Rarity: Rare\nC\nB'))
})

test('value bag: a long list is capped', () => {
  let rows = []
  for (let i = 0; i < b.BAG_MAX_ROWS + 5; i++) rows = b.addToBag(rows, chaos(`k${i}`, 1, 1))
  assert.equal(rows.length, b.BAG_MAX_ROWS)
  assert.equal(rows[0].key, `k${b.BAG_MAX_ROWS + 4}`)
})
