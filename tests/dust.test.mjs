// Deathloom fork (Codex tools 3/3): dust per chaos.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/dust.mjs')

test('dust: formula by item level, quality and extras', () => {
  // ilvl 84: 50 + 44 + 6 + 400 = 500 -> x5 = 2500 per disenchant value point
  assert.equal(m.dustValue(1, { itemLevel: 84, quality: 0, extras: 0 }), 2500)
  assert.equal(m.dustValue(1, { itemLevel: 100, quality: 0, extras: 0 }), 2500, 'capped at 84')
  assert.equal(m.dustValue(1, { itemLevel: 1, quality: 0, extras: 0 }), 250)
  assert.equal(m.dustValue(1, { itemLevel: 68, quality: 0, extras: 0 }), 500)
  assert.equal(m.dustValue(2, { itemLevel: 84, quality: 20, extras: 1 }), 9500)
  // float edge: 891.16 * 2500 * 1.4
  assert.equal(m.dustValue(891.16, { itemLevel: 84, quality: 20, extras: 0 }), 3119060)
})

test('dust: settings are clamped', () => {
  assert.deepEqual(m.clampSettings({ itemLevel: 500, quality: -3, extras: 2.4 }), { itemLevel: 100, quality: 0, extras: 2 })
  assert.deepEqual(m.clampSettings(null), m.DEFAULT_DUST)
  assert.deepEqual(m.clampSettings({ itemLevel: NaN }), m.DEFAULT_DUST)
})

test('dust: rows ranked by dust per chaos, cheapest variant', () => {
  const uniques = [
    { refName: 'Goldrim', name: 'Goldrim', base: 'Leather Cap', disenchantValue: 1 },
    { refName: 'Kaom\'s Heart', name: 'Kaom\'s Heart', base: 'Glorious Plate', disenchantValue: 4 },
    { refName: 'Goldrim', name: 'Goldrim', base: 'Leather Cap', disenchantValue: 1 },
    { refName: 'Unpriced', name: 'Unpriced', base: 'Ring', disenchantValue: 10 }
  ]
  const items = [
    { ns: 'UNIQUE', name: 'Goldrim', chaos: 1 },
    { ns: 'UNIQUE', name: "Kaom's Heart", chaos: 200 },
    { ns: 'UNIQUE', name: "Kaom's Heart", variant: '6L', chaos: 300 },
    { ns: 'ITEM', name: 'Goldrim', chaos: 0.1 }
  ]
  const rows = m.dustRows(uniques, items, m.DEFAULT_DUST)
  assert.equal(rows.length, 3, 'duplicates dropped')
  const sorted = m.sortDust(rows, 'perChaos')
  assert.deepEqual(sorted.map(r => r.refName), ['Goldrim', "Kaom's Heart", 'Unpriced'])
  assert.equal(sorted[0].perChaos, 2500)
  assert.equal(sorted[1].chaos, 200)
  assert.equal(sorted[2].perChaos, null)
  assert.deepEqual(m.sortDust(rows, 'dust').map(r => r.refName), ['Unpriced', "Kaom's Heart", 'Goldrim'])
})

test('dust: compact numbers', () => {
  assert.equal(m.compactNumber(950), '950')
  assert.equal(m.compactNumber(1500), '1,500') // idea 27: in full up to 9,999)
  assert.equal(m.compactNumber(34000), '34k')
  assert.equal(m.compactNumber(1250000), '1.3M')
})
