// Deathloom fork (N15): sell advice from your ledger.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/sold-history.mjs')
const sale = (item, price, at, direction = 'from') => ({ id: String(at), at, direction, char: 'x', item, price, league: 'L' })

test('sold history: whole-word match, most used currency, median per item', () => {
  const ledger = [
    sale('Tabula Rasa Simple Robe', '5 chaos', 1),
    sale('Tabula Rasa Simple Robe', '7 chaos', 2),
    sale('Tabula Rasa Simple Robe', '6 Chaos Orb', 3),
    sale('Tabula Rasa Simple Robe', '1 divine', 4),
    sale('Tabula Rasa Simple Robe', '50 chaos', 5, 'to'),
    sale('Rasa Thing', '99 chaos', 6),
    sale('10 Orb of Alteration', '1 chaos', 7)
  ]
  const s = m.soldStats(ledger, 'Tabula Rasa')
  assert.deepEqual(s, { count: 3, currency: 'chaos', median: 6, low: 5, high: 7, lastAt: 3 })
  assert.equal(m.soldText(s), 'You sold 3 for 6 chaos each (middle price) (5–7)')
  const alt = m.soldStats(ledger, 'Orb of Alteration')
  assert.equal(alt.median, 0.1)
  assert.equal(m.soldText(alt), 'You sold one for 0.1 chaos')
  assert.equal(m.soldStats(ledger, 'Mageblood'), null)
  assert.equal(m.soldStats(ledger, 'ab'), null)
})

test('sold history: prices', () => {
  assert.deepEqual(m.parsePrice('1,5 divine'), { amount: 1.5, currency: 'divine' })
  assert.deepEqual(m.parsePrice('3 Exalted Orb'), { amount: 3, currency: 'exalted' })
  assert.equal(m.parsePrice('free'), null)
  assert.equal(m.parsePrice('0 chaos'), null)
})
