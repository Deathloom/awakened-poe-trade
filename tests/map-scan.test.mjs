// Deathloom fork (map scan): OCR line matching and the text-line finder.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/map-scan.mjs')
const b = await import('./.build/text-bands.mjs')

const index = m.buildModIndex([
  'Monsters reflect #% of Physical Damage',
  'Monsters reflect #% of Elemental Damage',
  'Players have #% less Recovery Rate of Life and Energy Shield',
  '+#% Monster Physical Damage Reduction',
  'Monsters deal #% extra Physical Damage as Fire',
  'Area contains two Unique Bosses',
  'Players are Cursed with Temporal Chains, with #% increased Effect\nsecond line #'
])

test('map scan: exact line keeps its numbers', () => {
  const r = m.matchScannedLine('Monsters reflect 18% of Elemental Damage', index)
  assert.equal(r.text, 'Monsters reflect 18% of Elemental Damage')
  assert.equal(r.score, 1)
})

test('map scan: OCR slips are fixed (letters in numbers, a wrong letter)', () => {
  assert.equal(m.matchScannedLine('Monsters refiect l8% of Physlcal Damage', index).text,
    'Monsters reflect 18% of Physical Damage')
  assert.equal(m.matchScannedLine('Players have 4O% less Recovery Rate of Life and Energy Shie1d', index).text,
    'Players have 40% less Recovery Rate of Life and Energy Shield')
  assert.equal(m.matchScannedLine('Area contalns two Unique Bosses', index).text, 'Area contains two Unique Bosses')
})

test('map scan: the template sign is kept, not doubled', () => {
  assert.equal(m.matchScannedLine('+40% Monster Physical Damage Reduction', index).text,
    '+40% Monster Physical Damage Reduction')
})

test('map scan: unknown lines and lost numbers are not guessed', () => {
  const r = m.matchScannedLine('Your Maps contain a Shrine', index)
  assert.equal(r.text, null)
  const lost = m.matchScannedLine('Monsters reflect % of Elemental Damage', index)
  assert.equal(lost.text, null)
})

test('map scan: multi-line mods match line by line', () => {
  assert.equal(m.matchScannedLine('Players are Cursed with Temporal Chains, with 50% increased Effect', index).text,
    'Players are Cursed with Temporal Chains, with 50% increased Effect')
})

test('map scan: property values and the magic map name are dropped', () => {
  const lines = m.matchScannedLines(['+80%', 'Ceremonial Strand Map of Toughness', 'Monsters reflect 18% of Elemental Damage', 'Something odd here we cannot read'], index)
  const kept = lines.filter(m.keepScannedLine)
  assert.deepEqual(kept.map(l => l.text ?? l.read), ['Monsters reflect 18% of Elemental Damage', 'Something odd here we cannot read'])
})

test('map scan: item text for the PoE1 map check', () => {
  const lines = m.matchScannedLines(['Monsters reflect 18% of Elemental Damage'], index)
  const text = m.scanItemText(lines, { itemClass: 'Item Class: ', rarity: 'Rarity: ', rare: 'Rare', mapBase: 'Map', name: 'Map scan', modLine: 'Prefix Modifier' })
  assert.equal(text, 'Item Class: Maps\nRarity: Rare\nMap scan\nMap\n--------\n{ Prefix Modifier }\nMonsters reflect 18% of Elemental Damage')
})

function drawMask (w, h, rects) {
  const mask = new Uint8Array(w * h)
  for (const [x, y, rw, rh] of rects) {
    for (let yy = y; yy < y + rh; ++yy) for (let xx = x; xx < x + rw; ++xx) if ((xx + yy) % 3) mask[yy * w + xx] = 1
  }
  return mask
}

test('text bands: finds centred lines, drops short marks and far-off text', () => {
  const W = 400; const H = 300
  const mask = drawMask(W, H, [
    [100, 20, 200, 12], // line 1
    [120, 40, 160, 12], // line 2 (centred too)
    [130, 41, 1, 1],
    [140, 60, 4, 12], // a dot: narrower than twice its height
    [5, 200, 80, 12], // text far off to the side
    [100, 250, 200, 60] // a big blue block: too tall
  ])
  const bands = b.findTextBands(mask, W, H, { minHeight: 6, maxHeight: 30, centreTolerance: 60 })
  assert.deepEqual(bands.map(x => [x.y, x.height]), [[20, 12], [40, 12]])
  assert.ok(bands[0].x <= 101 && bands[0].width >= 198)
})

test('text bands: a wide gap splits a row, the bigger piece wins', () => {
  const W = 400; const H = 50
  const mask = drawMask(W, H, [[10, 10, 40, 10], [200, 10, 150, 10]])
  const bands = b.findTextBands(mask, W, H, { minHeight: 6, maxHeight: 30 })
  assert.equal(bands.length, 1)
  assert.ok(bands[0].x >= 199 && bands[0].x <= 201)
})
