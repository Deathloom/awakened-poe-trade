// Deathloom fork (B2): PoE2 poe.ninja lists → the line format the PoE2 price code searches
import test from 'node:test'
import assert from 'node:assert/strict'

const n = await import('./.build/ninja-poe2.mjs')
const cat = (type) => n.NINJA_CATEGORIES.find(c => c.type === type)

// same search the PoE2 Prices.ts findPriceByQuery does
function find (entry, name, variant) {
  const key = JSON.stringify({ name, variant, primaryValue: 0 }).replace(':0}', ':')
  const start = entry.lines.indexOf(key)
  if (start === -1) return null
  return JSON.parse(entry.lines.slice(start, entry.lines.indexOf('}}', start) + 2))
}

const exchange = {
  core: { items: [], rates: { exalted: 421.8, chaos: 13.51 }, primary: 'divine', secondary: 'chaos' },
  items: [
    { id: 'divine', name: 'Divine Orb', detailsId: 'divine-orb' },
    { id: 'alch', name: 'Orb of Alchemy', detailsId: 'orb-of-alchemy' }
  ],
  lines: [
    { id: 'alch', primaryValue: 0.008, volumePrimaryValue: 31.3, maxVolumeCurrency: 'divine', maxVolumeRate: 124.5, sparkline: { data: [-3, null, -5], totalChange: -5 } },
    { id: 'divine', primaryValue: 1, sparkline: { data: [], totalChange: 0 } },
    { id: 'unknown', primaryValue: 5 }
  ]
}

const stash = {
  core: { rates: { exalted: 377.4, chaos: 12.65 }, primary: 'divine' },
  lines: [
    { name: 'Temporalis', baseType: 'Silk Robe', detailsId: 'temporalis-silk-robe', primaryValue: 6649, listingCount: 2, corrupted: false, sparkLine: { data: [1], totalChange: 1 } },
    { name: 'Temporalis', baseType: 'Silk Robe', detailsId: 'temporalis-silk-robe-x', primaryValue: 40, listingCount: 10, corrupted: false, sparkLine: { data: [1], totalChange: 1 } },
    { name: 'Temporalis', baseType: 'Runemastered Silk Robe', detailsId: 'temporalis-rm', primaryValue: 5360, listingCount: 9, corrupted: false },
    { name: 'Bad', baseType: 'Ring', detailsId: 'bad', primaryValue: 'x' }
  ]
}

test('poe2 prices: exchange list lines are found by name, sparkline last', () => {
  const e = n.toDbEntry(cat('Currency'), exchange)
  assert.equal(e.ns, 'ITEM'); assert.equal(e.cx, true); assert.equal(e.url, 'currency')
  const alch = find(e, 'Orb of Alchemy', undefined)
  assert.equal(alch.primaryValue, 0.008)
  assert.equal(alch.detailsId, 'orb-of-alchemy')
  assert.equal(alch.volumePrimaryValue, 31.3)
  assert.deepEqual(alch.sparkline, { totalChange: -5, data: [-3, null, -5] })
  assert.equal(find(e, 'Divine Orb', undefined).primaryValue, 1)
  assert.equal(e.lines.includes('unknown'), false)
})

test('poe2 prices: uniques match name + base, most listed first, bad values skipped', () => {
  const e = n.toDbEntry(cat('UniqueArmours'), stash)
  assert.equal(e.ns, 'UNIQUE')
  assert.equal(find(e, 'Temporalis', 'Silk Robe').primaryValue, 40)
  assert.equal(find(e, 'Temporalis', 'Runemastered Silk Robe').primaryValue, 5360)
  assert.equal(find(e, 'Temporalis', undefined), null)
  assert.equal(e.lines.includes('"Bad"'), false)
  // flasks have no base in the lookup, relics use "Relic"
  assert.equal(find(n.toDbEntry(cat('UniqueFlasks'), stash), 'Temporalis', undefined).primaryValue, 40)
  assert.equal(find(n.toDbEntry(cat('UniqueSanctumRelics'), stash), 'Temporalis', 'Relic').primaryValue, 40)
})

test('poe2 prices: rates, paths and empty input', () => {
  assert.equal(n.coreRate(exchange, 'exalted'), 421.8)
  assert.equal(n.coreRate(stash, 'chaos'), 12.65)
  assert.equal(n.coreRate({ core: { primary: 'exalted', rates: { chaos: 1 } } }, 'chaos'), undefined)
  assert.equal(n.coreRate(null, 'chaos'), undefined)
  assert.equal(n.toDbEntry(cat('Currency'), null), null)
  assert.equal(n.toDbEntry(cat('Currency'), { lines: [] }), null)
  assert.equal(n.ninjaListPath(cat('Currency'), 'HC Forbidden Rites'),
    'poe.ninja/poe2/api/economy/exchange/current/overview?league=HC%20Forbidden%20Rites&type=Currency')
  assert.equal(n.ninjaListPath(cat('UniqueWeapons'), 'Forbidden Rites'),
    'poe.ninja/poe2/api/economy/stash/current/item/overview?league=Forbidden%20Rites&type=UniqueWeapons')
  // every category has a page slug and a known namespace
  for (const c of n.NINJA_CATEGORIES) {
    assert.match(c.url, /^[a-z-]+$/)
    assert.ok(['ITEM', 'GEM', 'UNIQUE'].includes(c.ns))
  }
})
