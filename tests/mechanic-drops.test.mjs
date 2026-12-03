// Deathloom fork (Advisor: mechanic drops, 3 Dec 2026): drops + div cards per mechanic.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/mechanic-drops.mjs')
const cv = await import('./.build/content-value.mjs')
const t = await import('./.build/strategy-table.mjs')

const L = [
  { ns: 'ITEM', name: 'Faceted Fossil', chaos: 300, type: 'Fossil', url: 'u1' },
  { ns: 'ITEM', name: 'Jagged Fossil', chaos: 2, type: 'Fossil' },
  { ns: 'ITEM', name: 'Hollow Fossil', chaos: 50, type: 'Fossil' },
  { ns: 'DIVINATION_CARD', name: 'Dark Temptation', chaos: 4, type: 'DivinationCard' },
  { ns: 'DIVINATION_CARD', name: "Gemcutter's Mercy", chaos: 500, type: 'DivinationCard' },
  { ns: 'UNIQUE', name: 'Glorious Vanity', chaos: 900, type: 'UniqueJewel' },
  { ns: 'UNIQUE', name: 'Glorious Vanity', chaos: 5000, type: 'UniqueJewel', variant: 'x' }
]

test('mechanic drops: ninja list top N, cards priced, best = most valuable', () => {
  const delve = m.mechanicTable('poe1').find(d => d.id === 'delve')
  const row = m.mechanicRow(delve, L)
  assert.deepEqual(row.drops.map(d => d.name), ['Faceted Fossil', 'Hollow Fossil', 'Jagged Fossil'])
  assert.equal(row.drops[0].url, 'u1')
  assert.equal(row.cards[0].name, "Gemcutter's Mercy")
  assert.equal(row.cards[0].card, true)
  assert.equal(row.best.name, "Gemcutter's Mercy")
  // unpriced cards go last
  assert.equal(row.cards.at(-1).value, null)
})

test('mechanic drops: named uniques use the cheapest line; mechanics sorted by best value', () => {
  const rows = m.mechanicRows(m.mechanicTable('poe1'), L)
  const legion = rows.find(r => r.def.id === 'legion')
  assert.equal(legion.drops[0].name, 'Glorious Vanity')
  assert.equal(legion.drops[0].value, 900)
  assert.equal(rows[0].def.id, 'legion')
  assert.equal(rows[1].def.id, 'delve')
  // nothing priced: after priced ones
  const firstUnpriced = rows.findIndex(r => r.best == null)
  assert.ok(rows.slice(firstUnpriced).every(r => r.best == null))
})

test('mechanic drops: data is sane for both games', () => {
  for (const game of ['poe1', 'poe2']) {
    const defs = m.mechanicTable(game)
    assert.ok(defs.length >= 6)
    assert.equal(new Set(defs.map(d => d.id)).size, defs.length)
    const content = new Set(cv.CONTENT_TABLES[game].map(d => d.id))
    for (const d of defs) {
      assert.ok(d.howTo.length > 20, d.id)
      assert.ok(d.drops.length || d.ninja?.length || d.cards?.length, d.id)
      if (d.contentId) assert.ok(content.has(d.contentId), `${game} ${d.id} → Content value ${d.contentId}`)
      for (const x of [...d.drops, ...(d.cards ?? [])]) assert.ok(x.name && x.how, `${d.id} ${x.name}`)
    }
  }
  // PoE2 has no divination cards
  assert.ok(m.mechanicTable('poe2').every(d => !d.cards?.length))
  // every content in Content value has a mechanic here
  for (const game of ['poe1', 'poe2']) {
    for (const c of cv.CONTENT_TABLES[game]) assert.ok(m.mechanicTable(game).some(d => d.contentId === c.id), `${game} ${c.id}`)
  }
})

test('mechanic drops: every Advisor strategy finds its mechanic', () => {
  for (const game of ['poe1', 'poe2']) {
    for (const s of t.strategyTable(game).strategies) {
      assert.ok(m.mechanicFor(m.mechanicTable(game), s.mechanic), `${game} ${s.id} (${s.mechanic})`)
    }
  }
})

test('mechanic drops carry the same item type tags as Content value', () => {
  const delve = m.mechanicTable('poe1').find(d => d.id === 'delve')
  const row = m.mechanicRow(delve, L)
  assert.ok(row.drops.every(d => d.kind === 'fossil'))
  assert.ok(row.cards.every(d => d.kind === 'card'))
})
