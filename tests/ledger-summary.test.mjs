// Deathloom fork (100 ideas #5, #12): ledger by week and by kind of item.
import test from 'node:test'
import assert from 'node:assert/strict'

const L = await import('./.build/ledger-summary.mjs')

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime()
const e = (direction, item, price, when, league = 'Keepers') => ({ id: `${item}-${when}`, at: when, direction, char: 'X', item, price, league })
// "N chaos" / "N divine" (divine = 200 chaos); anything else unknown
const valueOf = (x) => {
  const m = /^(\d+(?:\.\d+)?) (chaos|divine)$/.exec(x.price)
  return m ? Number(m[1]) * (m[2] === 'divine' ? 200 : 1) : undefined
}

test('weeks start on Monday, newest first, split by league', () => {
  assert.equal(new Date(L.weekStart(at(2026, 12, 20))).getDay(), 1, 'Sunday 20 Dec belongs to Monday 14 Dec')
  assert.equal(L.weekStart(at(2026, 12, 20)), L.weekStart(at(2026, 12, 14, 0)))
  const weeks = L.ledgerByWeek([
    e('from', 'Tabula Rasa', '10 chaos', at(2026, 12, 15)),
    e('to', 'Divine Orb', '1 divine', at(2026, 12, 16)),
    e('from', 'Mageblood', '50 divine', at(2026, 12, 22)),
    e('from', 'Thing', 'a lot', at(2026, 12, 22)),
    e('from', 'Old', '5 chaos', at(2026, 12, 22), 'Standard')
  ], valueOf)
  assert.deepEqual(weeks.map(w => [w.week, w.league, w.net, w.trades, w.unpriced]), [
    ['Week of 21 Dec', 'Keepers', 10000, 2, 1],
    ['Week of 21 Dec', 'Standard', 5, 1, 0],
    ['Week of 14 Dec', 'Keepers', -190, 2, 0]
  ])
})

test('kinds from the poe.ninja list type, best net first', () => {
  assert.equal(L.kindOfType('UniqueArmour'), 'unique')
  assert.equal(L.kindOfType('SkillGem'), 'gem')
  assert.equal(L.kindOfType('DivinationCard'), 'card')
  assert.equal(L.kindOfType('BlightedMap'), 'map')
  assert.equal(L.kindOfType('Scarab'), 'currency')
  assert.equal(L.kindOfType(undefined), 'other')
  const kinds = { 'Tabula Rasa': 'unique', 'Divine Orb': 'currency', Enlighten: 'gem' }
  const rows = L.ledgerByKind([
    e('from', 'Tabula Rasa', '10 chaos', 1),
    e('from', 'Tabula Rasa', '12 chaos', 2),
    e('to', 'Divine Orb', '1 divine', 3),
    e('from', 'Enlighten', '2 divine', 4),
    e('from', 'Rare ring', '30 chaos', 5)
  ], x => kinds[x.item] ?? 'other', valueOf)
  assert.deepEqual(rows.map(r => [r.label, r.net, r.trades]), [
    ['Gems', 400, 1], ['Other items', 30, 1], ['Uniques', 22, 2], ['Currency and fragments', -200, 1]
  ])
})
