// Deathloom fork (22 Dec ideas, #34): Jump to anything finds your own data (palette-data.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const p = await import('./.build/palette-data.mjs')

const src = {
  trades: [
    { item: 'Headhunter', char: 'Buyer1', price: '30 divine', direction: 'from', at: 2 },
    { item: 'Chaos Orb', char: 'Seller2', price: '1 chaos', direction: 'to', at: 1 }
  ],
  strategies: [{ name: 'Essence farming', maps: 12 }, { name: 'Breach', maps: 1 }],
  mapNotes: [{ map: 'Strand', text: 'great layout, skip the boss' }],
  alerts: [{ text: 'Price alert: Headhunter under 25 divine', at: 3 }]
}

test('needs 3 letters; matches every word, opens the right tab', () => {
  assert.deepEqual(p.dataEntries(src, 'he'), [])
  const r = p.dataEntries(src, 'headhunter')
  assert.deepEqual(r.map(e => e.go), ['trade/whispers', 'reference/alerts'])
  assert.match(r[0].path, /sold to Buyer1/)
  assert.equal(r[0].kind, 'data')
  assert.deepEqual(p.dataEntries(src, 'essence').map(e => [e.go, e.hint]), [['mapping/farm', '12 maps in the Farming log']])
  assert.deepEqual(p.dataEntries(src, 'skip boss').map(e => e.go), ['mapping/session'])
  assert.deepEqual(p.dataEntries(src, 'strand layout').map(e => e.label), ['Strand'])
  assert.deepEqual(p.dataEntries(src, 'nothing here'), [])
})

test('at most 5 of a kind, newest trades first', () => {
  const many = { ...src, trades: Array.from({ length: 9 }, (_, i) => ({ item: 'Divine Orb', char: `P${i}`, price: '1', direction: 'to', at: i })) }
  const r = p.dataEntries(many, 'divine')
  assert.equal(r.filter(e => e.go === 'trade/whispers').length, 5)
  assert.match(r[0].path, /P8/)
})
