// Deathloom fork (W6): unidentified unique gamble (worst / average / best).
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/unid-gamble.mjs')

const L = [
  { ns: 'UNIQUE', name: 'Glorious Vanity', variant: 'Timeless Jewel', chaos: 300 },
  { ns: 'UNIQUE', name: 'Lethal Pride', variant: 'Timeless Jewel', chaos: 40 },
  { ns: 'UNIQUE', name: 'Brutal Restraint', variant: 'Timeless Jewel', chaos: 20 },
  { ns: 'UNIQUE', name: 'Militant Faith', variant: 'Timeless Jewel', chaos: 60 },
  { ns: 'UNIQUE', name: 'Kaom\'s Heart', variant: 'Glorious Plate', chaos: 50 },
  { ns: 'UNIQUE', name: 'Kaom\'s Heart', variant: 'Glorious Plate, 6L', chaos: 5 },
  { ns: 'UNIQUE', name: 'Tabula Rasa', variant: 'Simple Robe, 6L', chaos: 9 },
  { ns: 'UNIQUE', name: 'Starforge', variant: 'Relic, Infernal Sword', chaos: 1 },
  { ns: 'UNIQUE', name: 'Starforge', variant: 'Infernal Sword', chaos: 400 },
  { ns: 'UNIQUE', name: 'Starforge', variant: 'Something Else', chaos: 100 },
  { ns: 'ITEM', name: 'Elegant Hubris', chaos: 999 },
  { ns: 'UNIQUE', name: 'Broken', chaos: 0 }
]

test('unid gamble: unique price skips linked and relic copies, prefers the base', () => {
  assert.equal(m.uniquePrice('Kaom\'s Heart', 'Glorious Plate', L), 50)
  assert.equal(m.uniquePrice('Tabula Rasa', 'Simple Robe', L), 9, 'only a linked listing: use it')
  assert.equal(m.uniquePrice('Starforge', 'Infernal Sword', L), 400, 'base match wins over a cheaper other variant')
  assert.equal(m.uniquePrice('Starforge', 'Nope', L), 100, 'no base match: cheapest plain')
  assert.equal(m.uniquePrice('Elegant Hubris', 'Timeless Jewel', L), null, 'only UNIQUE namespace')
  assert.equal(m.uniquePrice('Broken', 'X', L), null, 'zero price ignored')
})

test('unid gamble: rows sorted dearest first, unpriced last; summary uses equal odds', () => {
  const names = ['Lethal Pride', 'Elegant Hubris', 'Glorious Vanity', 'Brutal Restraint', 'Militant Faith']
  const rows = m.gambleRows(names, 'Timeless Jewel', L)
  assert.deepEqual(rows.map(r => r.name), ['Glorious Vanity', 'Militant Faith', 'Lethal Pride', 'Brutal Restraint', 'Elegant Hubris'])
  assert.equal(rows.at(-1).chaos, null)
  const s = m.gambleSummary(rows)
  assert.deepEqual(s, { total: 5, priced: 4, worst: 20, best: 300, average: 105 })
})

test('unid gamble: nothing to sum up for one unique or no prices', () => {
  assert.equal(m.gambleSummary([{ name: 'A', chaos: 5 }]), null)
  assert.equal(m.gambleSummary([{ name: 'A', chaos: null }, { name: 'B', chaos: null }]), null)
})
