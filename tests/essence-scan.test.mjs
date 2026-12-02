// Deathloom fork: essence scan (text read off the screen -> priced essences).
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/essence-scan.mjs')

const POE1 = [
  'Screaming Essence of Woe', 'Shrieking Essence of Woe', 'Deafening Essence of Woe',
  'Screaming Essence of Wrath', 'Shrieking Essence of Wrath',
  'Shrieking Essence of Greed', 'Deafening Essence of Greed',
  'Deafening Essence of Misery', 'Shrieking Essence of Misery', 'Essence of Hysteria', 'Essence of Horror'
]
const POE2 = ['Lesser Essence of the Body', 'Essence of the Body', 'Greater Essence of the Body', 'Perfect Essence of the Body', 'Essence of Ice']

test('essence scan: OCR noise and extra words still match the right essence', () => {
  assert.equal(m.matchLine('Screamlng Essence of Woe', POE1), 'Screaming Essence of Woe')
  assert.equal(m.matchLine('Shrieking Essence 0f Greed', POE1), 'Shrieking Essence of Greed')
  assert.equal(m.matchLine('» Screaming Essence of Wrath «', POE1), 'Screaming Essence of Wrath')
  assert.equal(m.matchLine('Imprisoned Monster', POE1), undefined)
  assert.equal(m.matchLine('Life: 12000', POE1), undefined)
})

test('essence scan: a monster seen in two screen parts is not counted twice', () => {
  const regions = [
    ['Gravicius Reborn', 'Screaming Essence of Woe', 'Shrieking Essence of Greed'],
    ['Screaming Essence of Woe', 'Screaming Essence of Woe', 'Shrieking Essence of Greed']
  ]
  const found = m.matchEssences(regions, POE1)
  assert.deepEqual(Object.fromEntries(found.map(f => [f.name, f.count])), {
    'Screaming Essence of Woe': 2, 'Shrieking Essence of Greed': 1
  })
})

test('essence scan: next tier, both games', () => {
  assert.equal(m.nextTier('Screaming Essence of Woe', 'poe1'), 'Shrieking Essence of Woe')
  assert.equal(m.nextTier('Deafening Essence of Woe', 'poe1'), undefined)
  assert.equal(m.nextTier('Essence of Hysteria', 'poe1'), undefined)
  assert.equal(m.nextTier('Lesser Essence of the Body', 'poe2'), 'Essence of the Body')
  assert.equal(m.nextTier('Essence of the Body', 'poe2'), 'Greater Essence of the Body')
  assert.equal(m.nextTier('Greater Essence of the Body', 'poe2'), 'Perfect Essence of the Body')
  assert.equal(m.nextTier('Perfect Essence of the Body', 'poe2'), undefined)
})

test('essence scan: PoE1 totals, upgrade and corruption-only list', () => {
  const prices = { 'Screaming Essence of Woe': 1, 'Shrieking Essence of Woe': 3, 'Shrieking Essence of Greed': 4, 'Deafening Essence of Greed': 10, 'Deafening Essence of Misery': 40, 'Shrieking Essence of Misery': 9, 'Essence of Hysteria': 25 }
  const r = m.essenceScan([{ name: 'Screaming Essence of Woe', count: 2 }, { name: 'Shrieking Essence of Greed', count: 1 }], n => prices[n], POE1, 'poe1')
  assert.equal(r.total, 6)
  assert.equal(r.upgradedTotal, 16)
  assert.equal(r.rows[0].name, 'Shrieking Essence of Greed')
  assert.deepEqual(r.rows[0].next, { name: 'Deafening Essence of Greed', price: 10 })
  assert.deepEqual(r.corruptOnly.map(c => c.name), ['Deafening Essence of Misery', 'Essence of Hysteria', 'Shrieking Essence of Misery'])
})

test('essence scan: PoE2 has no corruption block', () => {
  const r = m.essenceScan(m.matchEssences([['Greater Essence of the Body']], POE2), () => 2, POE2, 'poe2')
  assert.equal(r.total, 2)
  assert.equal(r.upgradedTotal, undefined)
  assert.equal(r.rows[0].next.name, 'Perfect Essence of the Body')
})
