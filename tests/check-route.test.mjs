// Deathloom fork (hotkey consolidation, 2 Dec 2026): one Check key (prices first, toggles maps / essences),
// the Open as… switch lists the rest, one Scan key falls back to the essence scan.
import test from 'node:test'
import assert from 'node:assert/strict'

const r = await import('./.build/check-route.mjs')

test('check key: prices first; maps, waystones and essences toggle to their other view', () => {
  const rare = (c) => ({ category: c, rarity: 'Rare', refName: 'x' })
  const map = 'Item Class: Maps\nRarity: Rare\nDread Halls\nStrand Map\n--------\nMap Tier: 16'
  for (const category of ['Map', 'Heist Contract', 'Heist Blueprint', 'Invitation', 'Chart']) {
    assert.equal(r.toggleKind('poe1', map, rare(category)), 'map', category)
  }
  assert.equal(r.toggleKind('poe1', map, { category: 'Map', rarity: 'Unique', refName: 'Maelström of Chaos' }), null)
  assert.equal(r.toggleKind('poe1', map, { category: undefined, rarity: 'Normal', refName: 'Expedition Logbook' }), 'map')
  for (const category of ['Gem', 'Currency', 'Body Armour', 'Jewel', 'Flask', undefined]) {
    assert.equal(r.toggleKind('poe1', 'Rarity: Rare\nFoo\nBar', rare(category)), null, String(category))
  }
  assert.equal(r.toggleKind('poe1', '', null), null)
  const ess1 = 'Item Class: Stackable Currency\nRarity: Currency\nDeafening Essence of Greed\n--------\nStack Size: 1/9'
  assert.equal(r.toggleKind('poe1', ess1, { category: 'Currency', rarity: 'Normal', refName: 'Deafening Essence of Greed' }), 'essence')
  const ess2 = 'Item Class: Stackable Currency\nRarity: Currency\nGreater Essence of Flames\n--------\nStack Size: 1/10'
  assert.equal(r.toggleKind('poe2', ess2, null), 'essence')
  const way = 'Item Class: Waystones\nRarity: Rare\nGrim Path\nWaystone (Tier 15)\n--------\nWaystone Tier: 15'
  assert.equal(r.toggleKind('poe2', way, null), 'waystone')
  assert.equal(r.toggleKind('poe2', 'Item Class: Waystones\nRarity: Normal\nWaystone (Tier 3)\n--------', null), 'waystone')
  assert.equal(r.toggleKind('poe2', 'Item Class: Stackable Currency\nRarity: Currency\nExalted Orb\n--------', null), null)

  // first press prices, the next switches, the next switches back
  assert.equal(r.checkView('map', null), 'price')
  assert.equal(r.checkView('map', 'price'), 'info')
  assert.equal(r.checkView('essence', 'info'), 'price')
  assert.equal(r.checkView('waystone', 'price'), 'info')
  assert.equal(r.checkView(null, 'price'), 'price')
})

test('next-press hint: says what the Check key shows next', () => {
  assert.equal(r.nextPressHint(null, 'price'), null)
  assert.equal(r.nextPressHint(null, 'info'), null)
  assert.match(r.nextPressHint('map', 'price'), /map check/)
  assert.match(r.nextPressHint('waystone', 'price'), /waystone mods/)
  assert.match(r.nextPressHint('essence', 'price'), /essence info/)
  for (const k of ['map', 'waystone', 'essence']) assert.equal(r.nextPressHint(k, 'info'), 'back to the price')
})

test('open as: PoE1 lists every target except the current card', () => {
  const ids = r.openAsOptions('poe1', { current: 'price', mapLike: true, craftable: true, hasName: true }).map(o => o.id)
  assert.deepEqual(ids, ['map', 'loot-filter', 'board', 'value-bag', 'wiki', 'poedb', 'coe', 'similar'])
  const m = r.openAsOptions('poe1', { current: 'map', mapLike: true, craftable: false, hasName: true }).map(o => o.id)
  assert.deepEqual(m, ['price', 'loot-filter', 'board', 'value-bag', 'wiki', 'poedb', 'similar'])
  const gear = r.openAsOptions('poe1', { current: 'price', mapLike: false, craftable: true, hasName: true }).map(o => o.id)
  assert.ok(!gear.includes('map'))
})

test('open as: PoE2 hides Craft of Exile and the map check', () => {
  const ids = r.openAsOptions('poe2', { current: 'price', mapLike: true, craftable: true, hasName: true }).map(o => o.id)
  assert.deepEqual(ids, ['loot-filter', 'board', 'value-bag', 'wiki', 'poedb', 'similar'])
  const noName = r.openAsOptions('poe2', { current: 'price', mapLike: false, craftable: false, hasName: false }).map(o => o.id)
  assert.deepEqual(noName, ['loot-filter', 'board', 'value-bag'])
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
