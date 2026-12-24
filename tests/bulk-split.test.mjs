// Deathloom fork (22 Dec ideas, #6): bulk buy splitter (bulk-split.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const b = await import('./.build/bulk-split.mjs')

const o = (id, ign, exchangeAmount, itemAmount, stock, extra = {}) => ({ id, ign, exchangeAmount, itemAmount, stock, isMine: false, accountStatus: 'online', ...extra })

test('cheapest per item first, whole lots, until the need is met', () => {
  const offers = [
    o('a', 'Ann', 10, 5, 12), // 2 each, 2 lots max
    o('b', 'Bob', 3, 2, 100), // 1.5 each
    o('c', 'Cat', 1, 1, 100) // 1 each, but offline below
  ]
  offers[2].accountStatus = 'offline'
  const p = b.splitBuy(offers, 40)
  assert.deepEqual(p.lines.map(l => [l.ign, l.lots, l.items, l.pay]), [['Bob', 20, 40, 60]])
  assert.equal(p.short, 0)
  const q = b.splitBuy([o('b', 'Bob', 3, 2, 10), o('a', 'Ann', 10, 5, 12)], 17)
  assert.deepEqual(q.lines.map(l => [l.ign, l.lots, l.items, l.pay]), [['Bob', 5, 10, 15], ['Ann', 2, 10, 20]])
  assert.equal(q.items, 20)
  assert.equal(q.pay, 35)
})

test('own listings, zero stock and missing names are skipped; short when stock runs out', () => {
  const p = b.splitBuy([o('m', 'Me', 1, 1, 50, { isMine: true }), o('x', '', 1, 1, 50), o('y', 'Yan', 2, 4, 3), o('z', 'Zed', 2, 1, 6)], 10)
  assert.deepEqual(p.lines.map(l => l.ign), ['Zed'])
  assert.equal(p.short, 4)
  assert.deepEqual(b.splitBuy([], 5), { lines: [], items: 0, pay: 0, short: 5 })
})

test('whisper uses the trade site wording', () => {
  assert.equal(b.bulkWhisper({ id: 'b', ign: 'Bob', lots: 5, items: 10, pay: 15 }, 'Scorched Fossil', 'chaos', 'Keepers'),
    "@Bob Hi, I'd like to buy your 10 Scorched Fossil for my 15 Chaos Orb in Keepers.")
  assert.match(b.bulkWhisper({ id: 'b', ign: 'Bob', lots: 1, items: 3, pay: 0.5 }, 'Omen', 'divine', 'L'), /0\.5 Divine Orb in L\.$/)
})
