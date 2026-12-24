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

test('100 ideas #15: what you paid in the last 30 days', () => {
  const D = 24 * 60 * 60 * 1000
  const now = 100 * D
  const ledger = [
    sale('50 Orb of Alchemy', '25 chaos', now - 2 * D, 'to'),
    sale('20 Orb of Alchemy', '12 chaos', now - 5 * D, 'to'),
    sale('10 Orb of Alchemy', '9 chaos', now - 40 * D, 'to'),
    sale('30 Orb of Alchemy', '30 chaos', now - 1 * D)
  ]
  const b = m.boughtStats(ledger, 'Orb of Alchemy', now)
  assert.deepEqual(b, { count: 2, currency: 'chaos', median: 0.55, low: 0.5, high: 0.6, lastAt: now - 2 * D }, 'buys only, older than 30 days left out')
  assert.equal(m.boughtText(b), 'You paid 0.55 chaos each in your last 2 buys (middle price) (0.5–0.6)')
  assert.equal(m.boughtText({ ...b, count: 1, low: 0.5, high: 0.5, median: 0.5 }), 'You paid 0.5 chaos each last time')
  assert.equal(m.boughtStats(ledger, 'Chaos Orb', now), null)
  assert.equal(m.soldStats(ledger, 'Orb of Alchemy').count, 1, 'sales still count all of them')
})
