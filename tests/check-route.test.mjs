// Deathloom fork (hotkey consolidation, 2 Dec 2026): one Check key routes by item class,
// the Open as… switch lists the rest, one Scan key falls back to the essence scan.
import test from 'node:test'
import assert from 'node:assert/strict'

const r = await import('./.build/check-route.mjs')

test('check key: PoE1 maps and similar go to the map check, the rest to the price card', () => {
  for (const category of ['Map', 'Heist Contract', 'Heist Blueprint', 'Invitation', 'Chart']) {
    assert.equal(r.checkRoute('poe1', { category, rarity: 'Rare', refName: 'x' }), 'map', category)
  }
  assert.equal(r.checkRoute('poe1', { category: 'Map', rarity: 'Unique', refName: 'Maelström of Chaos' }), 'price')
  assert.equal(r.checkRoute('poe1', { category: undefined, rarity: 'Normal', refName: 'Expedition Logbook' }), 'map')
  for (const category of ['Gem', 'Currency', 'Body Armour', 'Jewel', 'Flask', undefined]) {
    assert.equal(r.checkRoute('poe1', { category, rarity: 'Rare', refName: 'x' }), 'price', String(category))
  }
  assert.equal(r.checkRoute('poe1', null), 'price')
})

test('check key: Open as… → Price and PoE2 always get the price card', () => {
  assert.equal(r.checkRoute('poe1', { category: 'Map', rarity: 'Rare', refName: 'x' }, true), 'price')
  assert.equal(r.checkRoute('poe2', { category: 'Map', rarity: 'Rare', refName: 'Waystone (Tier 15)' }), 'price')
})

test('open as: PoE1 lists every target except the current card', () => {
  const ids = r.openAsOptions('poe1', { current: 'price', mapLike: true, craftable: true, hasName: true }).map(o => o.id)
  assert.deepEqual(ids, ['map', 'loot-filter', 'board', 'wiki', 'poedb', 'coe', 'similar'])
  const m = r.openAsOptions('poe1', { current: 'map', mapLike: true, craftable: false, hasName: true }).map(o => o.id)
  assert.deepEqual(m, ['price', 'loot-filter', 'board', 'wiki', 'poedb', 'similar'])
  const gear = r.openAsOptions('poe1', { current: 'price', mapLike: false, craftable: true, hasName: true }).map(o => o.id)
  assert.ok(!gear.includes('map'))
})

test('open as: PoE2 hides Craft of Exile and the map check', () => {
  const ids = r.openAsOptions('poe2', { current: 'price', mapLike: true, craftable: true, hasName: true }).map(o => o.id)
  assert.deepEqual(ids, ['loot-filter', 'board', 'wiki', 'poedb', 'similar'])
  const noName = r.openAsOptions('poe2', { current: 'price', mapLike: false, craftable: false, hasName: false }).map(o => o.id)
  assert.deepEqual(noName, ['loot-filter', 'board'])
})

test('names from copied text (PoE2 / unparsed items) and wiki / poedb links per game', () => {
  const rare = 'Item Class: Body Armours\nRarity: Rare\nGale Shell\nExpert Hexer\'s Robe\n--------\nItem Level: 80'
  assert.deepEqual(r.itemNameFromText(rare), { name: 'Gale Shell', base: "Expert Hexer's Robe" })
  assert.equal(r.refNameFromText(rare), "Expert Hexer's Robe")
  const uniq = 'Item Class: Rings\r\nRarity: Unique\r\nKaom\'s Sign\r\nGarnet Ring\r\n--------'
  assert.equal(r.refNameFromText(uniq), "Kaom's Sign")
  const cur = 'Item Class: Stackable Currency\nRarity: Currency\nExalted Orb\n--------\nStack Size: 3/20'
  assert.deepEqual(r.itemNameFromText(cur), { name: 'Exalted Orb', base: null })
  assert.equal(r.itemNameFromText('nothing here'), null)
  assert.equal(r.wikiUrl('poe1', 'Exalted Orb'), 'https://www.poewiki.net/wiki/Exalted_Orb')
  assert.equal(r.wikiUrl('poe2', 'Exalted Orb'), 'https://www.poe2wiki.net/wiki/Exalted_Orb')
  assert.equal(r.poedbUrl('poe1', 'us', "Kaom's Sign"), 'https://poedb.tw/us/Kaoms_Sign')
  assert.equal(r.poedbUrl('poe2', 'us', 'Exalted Orb'), 'https://poe2db.tw/us/Exalted_Orb')
})

test('scan key: map-like text keeps the map scan, anything else falls back to the essence scan', () => {
  assert.ok(r.looksLikeMapTooltip(['Map Tier: 16', 'Item Quantity: +80%']))
  assert.ok(r.looksLikeMapTooltip(['Monsters reflect 18% of Elemental Damage']))
  assert.ok(r.looksLikeMapTooltip(['Waystone Tier: 15']))
  assert.ok(!r.looksLikeMapTooltip([]))
  assert.ok(!r.looksLikeMapTooltip(['Essence of Greed', 'Essence of Zeal', 'Rhoa']))
})
