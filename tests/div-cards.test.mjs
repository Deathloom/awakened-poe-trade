// Deathloom fork (Codex tools 2/3): divination card sets vs reward.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const m = await import('./.build/div-cards.mjs')

test('div cards: reward text', () => {
  assert.deepEqual(m.parseReward('20x Orb of Chance'), { count: 20, name: 'Orb of Chance', extras: [] })
  assert.deepEqual(m.parseReward("Voll's Devotion · Corrupted"), { count: 1, name: "Voll's Devotion", extras: ['Corrupted'] })
  assert.deepEqual(m.parseReward(''), { count: 1, name: '', extras: [] })
})

const ITEMS = [
  { ns: 'DIVINATION_CARD', name: 'The Fool', chaos: 1 },
  { ns: 'DIVINATION_CARD', name: 'A Dab of Ink', chaos: 10 },
  { ns: 'DIVINATION_CARD', name: 'The Brittle Emperor', chaos: 2 },
  { ns: 'DIVINATION_CARD', name: 'Rain of Chaos', chaos: 0.2 },
  { ns: 'ITEM', name: 'Orb of Chance', chaos: 0.5 },
  { ns: 'UNIQUE', name: "The Poet's Pen", variant: '6L', chaos: 300 },
  { ns: 'UNIQUE', name: "The Poet's Pen", chaos: 50, url: 'https://poe.ninja/x' },
  { ns: 'UNIQUE', name: "Voll's Devotion", chaos: 30 }
]

test('div cards: prices, set cost, flip', () => {
  const file = m.readCardFile({
    league: 'Covens',
    updated: '2026-12-01',
    cards: [
      ['The Fool', 4, '20x Orb of Chance'],
      ['A Dab of Ink', 9, "The Poet's Pen"],
      ['The Brittle Emperor', 8, "Voll's Devotion · Corrupted"],
      ['Rain of Chaos', 8, 'Chaos Orb'],
      ['Atziri\'s Arsenal', 4, 'Weapon · Corrupted'],
      ['bad', 0, 'x'],
      'junk'
    ]
  })
  assert.equal(file.cards.length, 5)
  const rows = Object.fromEntries(m.cardRows(file, ITEMS).map(r => [r.name, r]))
  assert.equal(rows['The Fool'].set, 4)
  assert.deepEqual(rows['The Fool'].value, { chaos: 10, exact: true, url: undefined })
  assert.equal(rows['The Fool'].profit, 6)
  // plain entry wins over the 6L variant
  assert.equal(rows['A Dab of Ink'].value.chaos, 50)
  assert.equal(rows['A Dab of Ink'].profit, -40)
  assert.equal(rows['The Brittle Emperor'].value.exact, false)
  assert.equal(rows['Rain of Chaos'].value.chaos, 1)
  assert.equal(rows["Atziri's Arsenal"].value, null)
  assert.equal(rows["Atziri's Arsenal"].card, null)
  assert.equal(rows["Atziri's Arsenal"].profit, null)
})

test('div cards: sort and search', () => {
  const file = m.readCardFile({ cards: [['The Fool', 4, '20x Orb of Chance'], ['A Dab of Ink', 9, "The Poet's Pen"], ['X', 1, 'Weapon']] })
  const rows = m.cardRows(file, ITEMS)
  assert.deepEqual(m.sortRows(rows, 'profit').map(r => r.name), ['The Fool', 'A Dab of Ink', 'X'])
  assert.deepEqual(m.sortRows(rows, 'name').map(r => r.name), ['A Dab of Ink', 'The Fool', 'X'])
  assert.deepEqual(m.filterRows(rows, 'poet pen').map(r => r.name), ['A Dab of Ink'])
  assert.equal(m.filterRows(rows, '  ').length, 3)
})

test('div cards: shipped list is valid', () => {
  const raw = JSON.parse(readFileSync(new URL('../renderer/public/data/div-cards.json', import.meta.url), 'utf8'))
  const file = m.readCardFile(raw)
  assert.ok(file.cards.length > 400)
  assert.equal(file.cards.length, raw.cards.length, 'no rows dropped')
  assert.ok(file.cards.some(([n, s, r]) => n === 'The Doctor' && s === 8 && r === 'Headhunter'))
})
