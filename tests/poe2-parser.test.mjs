// Deathloom fork (A2): PoE2 parser (ported from Exiled Exchange 2) against the
// real PoE2 data files and EE2's own item texts (tests/fixtures/poe2/items.ts).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'renderer', 'public')

globalThis.fetch = async (url) => {
  const buf = readFileSync(join(pub, String(url).replace(/^\//, '')))
  return {
    ok: true,
    text: async () => buf.toString('utf8'),
    json: async () => JSON.parse(buf.toString('utf8')),
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  }
}
// the trade data refresh timer must not keep the test process alive
const realSetInterval = globalThis.setInterval
globalThis.setInterval = (...a) => realSetInterval(...a).unref()
const quiet = console.error
console.error = () => {} // trade data download is offline on purpose
const poe2 = await import('./.build/poe2-parser.mjs')
await poe2.init('en')
console.error = quiet

const fx = poe2.fixtures
const parse = (item) => {
  const res = poe2.parseClipboard(item.rawText)
  assert.ok(res.isOk(), `parse failed: ${res.isErr() ? res.error : ''}`)
  return res.value
}
const sameRequires = (a, b) => {
  assert.ok(a.requires)
  for (const k of ['level', 'str', 'dex', 'int']) assert.equal(a.requires[k], b.requires?.[k], `requires.${k}`)
}

test('PoE2 parser: data loads', () => {
  assert.ok(poe2.ITEM_BY_REF('ITEM', 'Exalted Orb')?.length)
})

// same checks as EE2's specs/Parser/integration.test.ts and skillGem.test.ts
test('PoE2 parser: bow damage and requirements', () => {
  const it = parse(fx.RareItem)
  for (const f of ['weaponPHYSICAL', 'weaponELEMENTAL', 'weaponAS', 'weaponCRIT']) assert.equal(it[f], fx.RareItem[f], f)
  sameRequires(it, fx.RareItem)
})

test('PoE2 parser: spectre spirit', () => {
  const it = parse(fx.SpectreIncSpirit)
  assert.equal(it.weaponSPIRIT, fx.SpectreIncSpirit.weaponSPIRIT)
  sameRequires(it, fx.SpectreIncSpirit)
})

test('PoE2 parser: armour', () => {
  const it = parse(fx.NormalItem)
  for (const f of ['armourAR', 'armourEV', 'armourES']) assert.equal(it[f], fx.NormalItem[f], f)
  sameRequires(it, fx.NormalItem)
})

test('PoE2 parser: charm quality', () => {
  assert.equal(parse(fx.CharmQuality).quality, fx.CharmQuality.quality)
})

test('PoE2 parser: gems', () => {
  for (const g of [fx.UncutSkillGem, fx.UncutSpiritGem, fx.UncutSupportGem]) {
    const it = parse(g)
    assert.equal(it.category, g.category)
    assert.equal(it.gemLevel, undefined)
  }
  const meta = parse(fx.MetaSkillGem)
  assert.equal(meta.category, fx.MetaSkillGem.category)
  assert.equal(meta.gemLevel, fx.MetaSkillGem.gemLevel)
})

test('PoE2 parser: common item texts parse with their rarity and base', () => {
  const names = ['NormalItem', 'MagicItem', 'RareItem', 'UniqueItem', 'RareWithImplicit', 'HighDamageRareItem',
    'ArmourHighValueRareItem', 'WandRareItem', 'NormalShield', 'TwoImplicitItem', 'RareMap', 'FracturedItem',
    'RequiresOneAttribute', 'NewExplicitTypeDefinitions', 'ItemAllTheModifierTypes', 'UnidentifiedBase',
    'UnidentifiedTier', 'CharmQuality', 'BowThreeAugments']
  for (const n of names) {
    const it = parse(fx[n])
    assert.ok(it.info?.refName, `${n} has no base`)
    assert.ok(it.rarity, `${n} has no rarity`)
  }
  assert.equal(parse(fx.FracturedItem).isFractured, true)
  assert.equal(parse(fx.UniqueItem).rarity, 'Unique')
})

// 0.5.5 entries EE2 had not shipped yet (tools/poe2-additions)
test('PoE2 data: 0.5.5 additions load and a new unique parses', () => {
  assert.equal(poe2.ITEM_BY_REF('UNIQUE', 'Reverie')?.length, 2)
  assert.ok(poe2.ITEM_BY_REF('ITEM', 'Starlit Ore')?.length)
  assert.ok(poe2.STAT_BY_MATCH_STR('# to Level of all Herald Skill Gems'))
  const it = parse({ rawText: `Item Class: Rings
Rarity: Unique
Eshtera's Path
Ring
--------
Item Level: 80
--------
+10% to Fire Resistance
` })
  assert.equal(it.rarity, 'Unique')
  assert.equal(it.info?.refName, "Eshtera's Path")
})

test('PoE2 parser: text that is not an item is refused', () => {
  assert.ok(poe2.parseClipboard('not an item at all').isErr())
})

// A3: trade2 search request built from a parsed PoE2 item (what the Search button sends)
test('PoE2 trade: rare bow becomes a trade2 search with its mods', () => {
  const item = parse(fx.RareItem)
  const { presets, active } = poe2.createPresets(item, {
    league: 'Standard',
    currency: undefined,
    listingType: undefined,
    collapseListings: 'app',
    activateStockFilter: false,
    searchStatRange: 10,
    useEn: true,
    defaultAllSelected: true
  })
  const preset = presets.find(p => p.id === active) ?? presets[0]
  assert.ok(preset.stats.length > 0, 'no stat filters')
  for (const s of preset.stats) s.disabled = false
  const req = poe2.createTradeRequest(preset.filters, preset.stats, item)
  assert.ok(req.query, 'no query')
  assert.equal(req.sort?.price, 'asc')
  const ids = JSON.stringify(req.query.stats)
  assert.match(ids, /"(explicit|implicit|pseudo|rune)\.[a-z_0-9]+"/)
  assert.equal(req.query.filters.type_filters.filters.category.option, 'weapon.bow')
})

// Wave 5: Trade / Upgrade from a PoB-PoE2 gear item (headless PoB's game-format text)
const POB_RING = (cls) => [
  `Item Class: ${cls}`, 'Rarity: Rare', 'Smoke Loop', 'Iron Ring', '--------',
  'Item Level: 80', '--------',
  '{ Implicit Modifier }', 'Adds 1 to 4 Physical Damage to Attacks', '--------',
  '{ Prefix Modifier }', '+60 to maximum Life', '{ Suffix Modifier }', '+40% to Lightning Resistance', '{ Suffix Modifier }', '+30 to Strength', ''
].join('\n')

test('PoE2 gear trade: PoB-PoE2 ring gets its mods as minimums, Upgrade drops the base', () => {
  for (const cls of ['Rings', 'Ring']) {
    const exact = poe2.poe2GearTradeRequest(POB_RING(cls), 'exact', 'Standard')
    assert.equal(typeof exact, 'object', `${cls}: ${exact}`)
    assert.ok(exact.ticked >= 3, `${cls}: ticked ${exact.ticked}`)
    const stats = JSON.stringify(exact.query.query.stats)
    assert.match(stats, /pseudo_total_life","value":\{"min":\d+\},"disabled":false/)
    assert.match(stats, /elemental_resistance","value":\{"min":40\},"disabled":false/)
    assert.match(stats, /strength","value":\{"min":30\},"disabled":false/)
    assert.equal(exact.query.query.status.option, 'securable', 'instant buyout')
    assert.equal(exact.query.query.filters.misc_filters, undefined, 'no Corrupted/Mirrored/Sanctified: No from the build item')
    assert.equal(exact.query.query.type, 'Iron Ring')
    const up = poe2.poe2GearTradeRequest(POB_RING(cls), 'upgrade', 'Standard')
    assert.equal(up.query.query.type, undefined)
    assert.equal(up.query.query.filters.type_filters.filters.category.option, 'accessory.ring')
    assert.equal(up.query.query.filters.misc_filters, undefined)
  }
  assert.equal(typeof poe2.poe2GearTradeRequest('nope', 'exact', 'Standard'), 'string')
})

// Gerhard 19 Dec 2026: PoB-PoE2 calls this base "Torment Jacket", a name the game data and the
// trade site don't know; the search failed on the site ("The search is no longer valid")
const POB_TORMENT = [
  'Item Class: Body Armour', 'Rarity: Rare', 'Torment Jack', 'Torment Jacket', '--------',
  'Quality: +20% (augmented)', 'Evasion Rating: 942', 'Energy Shield: 312', '--------',
  'Sockets: S S', '--------', 'Item Level: 80', '--------',
  '{ Prefix Modifier }', '+126 to Evasion Rating', '{ Prefix Modifier }', '+48 to maximum Energy Shield',
  '{ Prefix Modifier }', '110% increased Evasion and Energy Shield', '{ Prefix Modifier }', '+214 to maximum Life',
  '{ Suffix Modifier }', '+45% to Cold Resistance', '{ Suffix Modifier }', '+45% to Lightning Resistance', ''
].join('\n')

test('PoE2 gear trade: a base name PoB uses that the game data lacks is searched as any base of its kind', () => {
  assert.ok(poe2.parseClipboard(POB_TORMENT).isErr(), 'still unknown to the PoE2 data: pick another renamed base for this test')
  for (const mode of ['exact', 'upgrade', 'similar']) {
    const r = poe2.poe2GearTradeRequest(POB_TORMENT, mode, 'Standard')
    assert.equal(typeof r, 'object', `${mode}: ${r}`)
    assert.equal(r.standIn, true)
    const q = r.query.query
    assert.equal(q.type, undefined, `${mode}: no base name in the search`)
    assert.ok(!JSON.stringify(q).includes('Torment'), `${mode}: no PoB or stand-in base name`)
    assert.equal(q.filters.type_filters.filters.category.option, 'armour.chest')
    if (mode !== 'similar') {
      assert.deepEqual(JSON.parse(JSON.stringify(q.filters.equipment_filters.filters)), { ev: { min: 942 }, es: { min: 312 } })
      assert.match(JSON.stringify(q.stats), /pseudo_total_life","value":\{"min":214\},"disabled":false/)
    }
  }
})

test('PoE2 gear trade: item class to trade category, PoB and game spelling', () => {
  assert.equal(poe2.poe2TradeCategory('Body Armour'), 'armour.chest')
  assert.equal(poe2.poe2TradeCategory('Body Armours'), 'armour.chest')
  assert.equal(poe2.poe2TradeCategory('Rings'), 'accessory.ring')
  assert.equal(poe2.poe2TradeCategory('Nothing'), undefined)
})

test('PoE2 gear trade (N1): similar keeps the price check defaults (no forced minimums)', () => {
  const sim = poe2.poe2GearTradeRequest(POB_RING('Rings'), 'similar', 'Standard')
  assert.equal(typeof sim, 'object', String(sim))
  assert.equal(sim.ticked, 0)
  assert.equal(sim.query.query.status.option, 'securable')
  const exact = poe2.poe2GearTradeRequest(POB_RING('Rings'), 'exact', 'Standard')
  const on = (q) => (JSON.stringify(q.query.query.stats).match(/"disabled":false/g) ?? []).length
  assert.ok(on(sim) <= on(exact))
})

// PoE2 1.0 (11 Dec 2026): EE2's 1.0 data + tools/poe2-additions, stat groups, new item classes
test('PoE2 data: 1.0 classes, renamed uniques and stat groups', () => {
  assert.equal(poe2.ITEM_BY_REF('ITEM', 'Hardwood Targe')?.[0].craftable.category, 'Targe')
  assert.equal(poe2.ITEM_BY_REF('ITEM', 'Blacksteel Crest Shield')?.[0].craftable.category, 'CrestShield')
  assert.equal(poe2.ITEM_BY_REF('ITEM', 'Clay Trap')?.[0].craftable.category, 'TrapTool')
  for (const u of ['The Biting Gale', 'Molten Tenet', 'Vow of Naoma', 'Pledge of Absolution']) {
    assert.ok(poe2.ITEM_BY_REF('UNIQUE', u)?.length, u)
  }
  assert.ok(poe2.ITEM_BY_REF('ITEM', 'Rune of Liberation')?.length)
  assert.ok(poe2.ITEM_BY_REF('GEM', 'Projected Mirage')?.length)
  // a stat that only exists inside a group line still resolves by text
  assert.ok(poe2.STAT_BY_MATCH_STR('# to Spirit'))
})

// PoE2 1.0.1 (24 Dec 2026): node 27417 became Explosives Expert, Prospero's Pact moved to 9609
// (tools/poe2-additions/matchers.json)
test('PoE2 data: 1.0.1 anointed notables', () => {
  const want = {
    'Allocates Explosives Expert': [27417, '9,4,4'],
    "Allocates Prospero's Pact": [9609, '5,5,1'],
    'Allocates Harmony of Elements': [16395, '6,1,3'],
    'Allocates Infinite Incantation': [64037, '6,0,1']
  }
  for (const [text, [value, oils]] of Object.entries(want)) {
    const found = poe2.STAT_BY_MATCH_STR(text)
    assert.ok(found, text)
    assert.equal(found.stat.id, 'mod_granted_passive_hash', text)
    assert.equal(found.matcher.value, value, text)
    assert.equal(found.matcher.oils, oils, text)
  }
})

// PoE2 1.0.1 (29 Dec 2026): items the trade site lists that EE2 hasn't shipped yet,
// and exchange tags renamed or missing (tools/poe2-additions/items.ndjson, tags.json)
test('PoE2 data: 1.0.1 items and exchange tags', () => {
  for (const u of ['Gatecrasher', 'Goldshaper', "Zalatl's Ire", 'Anoint in Blood']) assert.ok(poe2.ITEM_BY_REF('UNIQUE', u)?.length, u)
  assert.deepEqual(poe2.ITEM_BY_REF('UNIQUE', 'Gatecrasher').map(i => i.unique.base), ['Sturdy Crossbow', 'Runeforged Sturdy Crossbow'])
  for (const b of ['Enriched Crimson Amulet', 'Enriched Bloodstone Amulet', 'Runeforged Sturdy Crossbow', 'Runemastered Reckoner Jacket']) {
    assert.ok(poe2.ITEM_BY_REF('ITEM', b)?.length, b)
  }
  assert.deepEqual(poe2.ITEM_BY_REF('ITEM', 'Runemastered Reckoner Jacket')[0].armour, { ev: [223, 223], es: [68, 68] })
  for (const g of ['Toxic Residue', 'Scattered Fragments']) assert.equal(poe2.ITEM_BY_REF('GEM', g)?.[0].craftable.category, 'Support Skill Gem', g)
  const tag = (n) => poe2.ITEM_BY_REF('ITEM', n)?.[0].tradeTag
  assert.equal(tag('Essence of the Sanguar'), 'essence-of-the-sanguar')
  assert.equal(tag('Bloodbound Essence'), 'bloodbound-essence')
  assert.equal(tag('Bat Idol'), 'bat-idol')
  // renamed on the trade site in 1.0.1 (were crimson-copper, crimson-leather, crimson-silver)
  assert.equal(tag('Sanguar Resin'), 'sanguar-resin')
  assert.equal(tag('Sanguar Oil'), 'sanguar-oil')
  assert.equal(tag('Hawk Idol'), 'hawk-idol')
})

test('PoE2 stat groups: resolver picks the right member', () => {
  const { _resolveTranslation } = poe2.statTranslations
  const m = (ref, ids) => ({ ref, matchers: [{ string: '#% increased Armour' }], trade: { ids } })
  const shield = m('shield', { explicit: ['s'] })
  const other = m('other', { explicit: ['o'] })
  const select = { resolve: { strat: 'select', test: ['Shield', null] }, stats: [shield, other] }
  const base = { matchStr: '#% increased Armour', modType: 'explicit', roll: 1 }
  // 1.0 shield classes count as "Shield"
  assert.equal(_resolveTranslation(select, { ...base, itemCategory: 'Targe' }), shield)
  assert.equal(_resolveTranslation(select, { ...base, itemCategory: 'CrestShield' }), shield)
  assert.equal(_resolveTranslation(select, { ...base, itemCategory: 'Buckler' }), other)
  // "Overseer Tablet" in the data means the Tablet category
  const tablet = { resolve: { strat: 'select', test: ['Overseer Tablet', null] }, stats: [shield, other] }
  assert.equal(_resolveTranslation(tablet, { ...base, itemCategory: 'TowerAugment' }), shield)
  // socketed runes ("added-rune") resolve against rune trade ids
  const r1 = m('r1', { rune: ['r1'] })
  const r2 = m('r2', { rune: ['r2'] })
  const runes = { resolve: { strat: 'only-type', test: [{ rune: 'Body Armour' }, null] }, stats: [r1, r2] }
  assert.equal(_resolveTranslation(runes, { ...base, modType: 'added-rune', itemCategory: 'Body Armour' }), r1)
  assert.equal(_resolveTranslation(runes, { ...base, modType: 'added-rune', itemCategory: 'Gloves' }), r2)
  // a single on-trade member with different wording is not picked
  const wrong = { ref: 'w', matchers: [{ string: '# to Armour' }], trade: { ids: { explicit: ['w'] } } }
  const one = { resolve: { strat: 'select', test: [null, null] }, stats: [wrong, m('n', {})] }
  assert.equal(_resolveTranslation(one, base), undefined)
})
