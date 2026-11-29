// Deathloom fork (PoE2 parity P2): Market tools in PoE2 — prices in exalted,
// price alerts from poe.ninja's PoE2 lists, bulk ratios in exalted
import test from 'node:test'
import assert from 'node:assert/strict'

const n = await import('./.build/ninja-poe2.mjs')
const alerts = await import('./.build/price-alerts.mjs')
const bs = await import('./.build/bulk-sell.mjs')
const mt = await import('./.build/market-tools.mjs')
const cat = (type) => n.NINJA_CATEGORIES.find(c => c.type === type)

const exchange = {
  core: { rates: { exalted: 400, chaos: 13 }, primary: 'divine' },
  items: [
    { id: 'divine', name: 'Divine Orb', detailsId: 'divine-orb' },
    { id: 'exalted', name: 'Exalted Orb', detailsId: 'exalted-orb' },
    { id: 'alch', name: 'Orb of Alchemy', detailsId: 'orb-of-alchemy' }
  ],
  lines: [
    { id: 'divine', primaryValue: 1, sparkline: { data: [0, 0, 0], totalChange: 0 } },
    { id: 'exalted', primaryValue: 0.0025, sparkline: { data: [0, 25, -20], totalChange: -20 } },
    { id: 'alch', primaryValue: 0.01, sparkline: { data: [0, 25, null], totalChange: 0 } }
  ]
}
const stash = {
  core: { rates: { exalted: 400 }, primary: 'divine' },
  lines: [
    { name: 'Temporalis', baseType: 'Silk Robe', detailsId: 't-corrupt', primaryValue: 1, listingCount: 50, corrupted: true },
    { name: 'Temporalis', baseType: 'Silk Robe', detailsId: 't', primaryValue: 2, listingCount: 10, corrupted: false, sparkLine: { data: [10] } },
    { name: 'Temporalis', baseType: 'Runemastered Silk Robe', detailsId: 't-rm', primaryValue: 3, listingCount: 9 }
  ]
}

test('poe2 market: listings in exalted, one per name + variant, 7-day line in exalted', () => {
  const ex = n.exaltedLine(n.toDbEntry(cat('Currency'), exchange))
  assert.deepEqual(ex, [0, 25, -20])
  const cur = n.toListings(cat('Currency'), n.toDbEntry(cat('Currency'), exchange), 400, ex)
  const by = Object.fromEntries(cur.map(l => [l.name, l]))
  assert.equal(by['Divine Orb'].chaos, 400)
  assert.equal(by['Exalted Orb'].chaos, 1)
  assert.equal(by['Orb of Alchemy'].chaos, 4)
  assert.equal(by['Orb of Alchemy'].type, 'Currency')
  assert.equal(by['Orb of Alchemy'].category, 'currency')
  // exalted itself is flat; divine in exalted moves the other way to exalted's divine price
  assert.deepEqual(by['Exalted Orb'].graph, [0, 0, 0])
  assert.deepEqual(by['Divine Orb'].graph, [0, -20, 25])
  assert.deepEqual(by['Orb of Alchemy'].graph, [0, 0, null])
  const uniq = n.toListings(cat('UniqueArmours'), n.toDbEntry(cat('UniqueArmours'), stash), 400, ex)
  assert.equal(uniq.length, 2)
  const robe = uniq.find(l => l.variant === 'Silk Robe')
  assert.equal(robe.chaos, 800, 'uncorrupted line wins over a more-listed corrupted one')
  assert.equal(robe.ns, 'UNIQUE')
  assert.equal(n.toListings(cat('Currency'), null, 400, ex).length, 0)
  assert.equal(n.toListings(cat('Currency'), n.toDbEntry(cat('Currency'), exchange), 0, ex).length, 0)
  // shorter exalted line: lined up at the end, missing days keep the divine value
  assert.deepEqual(n.exaltedGraph([10, 10, 10], [0, 0]), [10, 10, 10])
  assert.deepEqual(n.exaltedGraph([10, 10], [0, 100, 0]), [-45, 10])
})

test('poe2 market: poe.ninja league slug', () => {
  assert.equal(n.ninjaLeagueSlug('Forbidden Rites'), 'forbiddenrites')
  assert.equal(n.ninjaLeagueSlug('HC Forbidden Rites'), 'forbiddenriteshc')
  assert.equal(n.ninjaLeagueSlug('Standard'), 'standard')
})

test('poe2 alerts: list path, exchange and stash prices', () => {
  assert.deepEqual(alerts.ninja2List('poe.ninja/poe2/api/economy/exchange/current/overview?league=Forbidden%20Rites&type=Currency'), { league: 'Forbidden Rites', type: 'Currency' })
  assert.deepEqual(alerts.ninja2List('poe.ninja/poe2/api/economy/stash/current/item/overview?league=Rites&type=UniqueArmours'), { league: 'Rites', type: 'UniqueArmours' })
  assert.equal(alerts.ninja2List('poe.ninja/poe2/api/economy/exchange/current/overview?league=Rites&type=Bad%20Type'), null)
  assert.equal(alerts.ninja2List('poe.ninja/poe1/api/economy/current/dense/overviews?league=Keepers'), null)
  assert.equal(alerts.ninja2List('evil.example/poe2/api/economy/exchange/current/overview?league=a&type=Currency'), null)
  assert.equal(alerts.ninjaLeague('poe.ninja/poe2/api/economy/exchange/current/overview?league=Rites&type=Currency'), null)
  assert.equal(alerts.ninja2Exalted(exchange), 400)
  assert.equal(alerts.ninja2Exalted({ core: { primary: 'chaos', rates: { exalted: 3 } } }), null)
  assert.equal(alerts.ninja2Divine(exchange, 'Orb of Alchemy'), 0.01)
  assert.equal(alerts.ninja2Divine(exchange, 'Mirror'), null)
  assert.equal(alerts.ninja2Divine(stash, 'Temporalis', 'Silk Robe'), 2)
  assert.equal(alerts.ninja2Divine(stash, 'Temporalis', 'Runemastered Silk Robe'), 3)
  assert.equal(alerts.ninja2Divine(null, 'x'), null)
})

test('poe2 alerts: validated with game, checked only against their own list', () => {
  const base = { league: 'Rites', type: 'Currency', name: 'Orb of Alchemy', label: 'Alch', dir: 'above', value: 5 }
  assert.equal(typeof alerts.validateAlertInput({ ...base, unit: 'exalted' }, 0), 'string', 'exalted needs game poe2')
  const ok = alerts.validateAlertInput({ ...base, unit: 'exalted', game: 'poe2' }, 0)
  assert.equal(ok.game, 'poe2')
  assert.equal(typeof alerts.validateAlertInput({ ...base, unit: 'chaos', game: 'poe2' }, 0), 'string')
  const p1 = alerts.validateAlertInput({ ...base, unit: 'chaos', game: 'x' }, 0)
  assert.equal(p1.game, undefined)
  assert.equal(alerts.isDuplicateAlert([{ ...base, unit: 'div' }], { ...base, unit: 'div', game: 'poe2' }), false)

  const rule = { ...ok, id: 'r1', createdAt: 0, armed: true }
  const poe1Rule = { ...base, unit: 'chaos', id: 'r2', createdAt: 0, armed: true, value: 1 }
  const state = { rules: [rule, poe1Rule], fired: [], pcAlways: false }
  // other list type: nothing happens
  const other = alerts.checkAlerts2(state, exchange, { league: 'Rites', type: 'Runes' }, 1000)
  assert.equal(other.state, state)
  const json = { ...exchange, lines: exchange.lines.map(l => l.id === 'alch' ? { ...l, primaryValue: 0.02 } : l) }
  const res = alerts.checkAlerts2(state, json, { league: 'Rites', type: 'Currency' }, 1000)
  assert.equal(res.fired.length, 1)
  assert.equal(res.fired[0].price, 8)
  assert.equal(res.fired[0].unit, 'exalted')
  assert.equal(alerts.alertText(res.fired[0]), 'Alch is above 5 ex (now 8 ex)')
  assert.equal(res.state.rules[1], poe1Rule, 'a PoE1 alert is never checked by a PoE2 list')
  // PoE1 lists never touch PoE2 alerts
  const blob = '{"type":"Currency","lines":[{"name":"Orb of Alchemy","chaos":50}]}'
  assert.equal(alerts.checkAlerts(state, blob, 'Rites', 1000).state.rules[0], rule)
  // saved state keeps game + exalted
  const back = alerts.readAlertState(JSON.parse(JSON.stringify(res.state)))
  assert.equal(back.rules[0].game, 'poe2')
  assert.equal(back.fired[0].unit, 'exalted')
})

test('poe2 bulk + sell: exalted ratios and notes', () => {
  const EX = { short: 'ex', word: 'exalted', item: 'Exalted Orb' }
  assert.equal(bs.parseExchange('12ex', 400, EX), 12)
  assert.equal(bs.parseExchange('12', 400, EX), 12)
  assert.equal(bs.parseExchange('8/ex', 400, EX), 1 / 8)
  assert.equal(bs.parseExchange('40:1 div', 400, EX), 10)
  assert.equal(bs.parseExchange('12c', 400, EX), null, 'chaos is not the small unit in PoE2')
  assert.equal(bs.parseExchange('12ex', 200), null, 'PoE1 unchanged: ex is not chaos')
  assert.equal(bs.parseExchange('12c', 200), 12)
  assert.equal(bs.bulkRatio(12, 400, EX), '12 ex each (33 per div)')
  assert.equal(bs.bulkRatio(0.25, 400, EX), '4 per exalted')
  assert.equal(bs.wtsLine([{ label: 'Alch', qty: 10, each: 4 }], 400, EX), 'WTS 10x Alch at 4 ex each (100 per div), 40 ex for all')
  assert.equal(mt.priceNote(45, 400, '~price', 'exalted'), '~price 45 exalted')
  assert.equal(mt.priceNote(45, 400), '~price 45 chaos')
  const rising = { chaos: 10, graph: [0, 5, 10, 15, 20, 25, 30] }
  assert.equal(mt.sellHint(rising).text, 'Rising: can wait')
  assert.equal(mt.buyHint(rising).text, 'Rising: buy soon')
  assert.equal(mt.buyHint({ chaos: 10, graph: [0, -5, -10, -15, -20] }).text, 'Falling: can wait')
})

// PoE2 wave 5: Shopping from the PoE2 build, waystone warnings
const bw = await import('./.build/poe2-build-wants.mjs')
const wr = await import('./.build/poe2-waystone-rules.mjs')
const mm = await import('./.build/map-mods.mjs')

test('poe2 build wants: uniques not ticked, priced by name (own base first), swap / rares left out', () => {
  const item = (slot, name, rarity, baseName, group = 'gear') => ({ slot, label: slot, group, name, title: rarity === 'Unique' ? name : undefined, baseName, rarity, type: '', mods: [], searchText: name, text: '' })
  const items = [
    item('Helmet', 'Goldrim', 'Unique', 'Felt Cap'),
    item('Ring 1', 'Blackheart', 'Unique', 'Iron Ring'),
    item('Ring 2', 'Blackheart', 'Unique', 'Iron Ring'),
    item('Body', 'Doom Shell', 'Rare', 'Plate'),
    item('Weapon 1 Swap', 'Quill Rain', 'Unique', 'Shortbow', 'swap'),
    item('Belt', 'Nobody Sells This', 'Unique', 'Belt'),
    item('Amulet', 'Got It', 'Unique', 'Amber Amulet')
  ]
  const L = (name, variant, chaos, ns = 'UNIQUE') => ({ ns, name, variant, chaos, category: 'unique-armours', type: 'UniqueArmours', url: '' })
  const listings = [L('Goldrim', 'Runemastered Felt Cap', 3), L('Goldrim', 'Felt Cap', 5), L('Blackheart', 'Iron Ring', 2), L('Quill Rain', 'Shortbow', 1), L('Got It', 'Amber Amulet', 9), L('Goldrim', undefined, 1, 'ITEM')]
  const owned = { Amulet: 'Got It|Amber Amulet' }
  const w = bw.poe2BuildWants(items, owned, listings)
  assert.deepEqual(w.add.map(l => `${l.name}·${l.variant}`), ['Goldrim·Felt Cap', 'Blackheart·Iron Ring'])
  assert.deepEqual(w.noPrice, ['Nobody Sells This'])
  assert.equal(w.owned, 1)
})

test('poe2 waystone rules: extra damage vs resistances, max res vs over-cap, recovery, cooldown', () => {
  const profile = (stats) => ({ stats: { Life: 4000, ...stats }, mainGems: [], gems: [], itemMods: [] })
  const lines = ['Monsters deal 30% of Damage as Extra Fire', 'Monsters deal 30% of Damage as Extra Cold', 'Monsters deal 20% of Damage as Extra Chaos',
    '-10% maximum Player Resistances', 'Players have 40% less Recovery Rate of Life and Energy Shield', 'Players have 20% less Cooldown Recovery Rate', 'Area contains 2 additional Shrines']
  const p = profile({ FireResist: 75, ColdResist: 60, LightningResist: 75, ChaosResist: -20, FireResistOverCap: 20, ColdResistOverCap: 0, LightningResistOverCap: 30, LifeRegenRecovery: 200, Cooldown: 0 })
  const w = wr.waystoneWarnings(lines, p)
  assert.deepEqual(w.map(x => x.mod), ['Monsters deal 30% of Damage as Extra Cold', 'Monsters deal 20% of Damage as Extra Chaos', '-10% maximum Player Resistances', 'Players have 40% less Recovery Rate of Life and Energy Shield'])
  assert.match(w[0].reason, /cold resistance is 60%/)
  // fine build: nothing flagged
  const tank = profile({ FireResist: 75, ColdResist: 75, LightningResist: 75, ChaosResist: 40, FireResistOverCap: 30, ColdResistOverCap: 30, LightningResistOverCap: 30 })
  assert.deepEqual(wr.waystoneWarnings(lines, tank), [])
  // never saved in PoB (no stats): no guesses
  assert.deepEqual(wr.waystoneWarnings(lines, { stats: {}, mainGems: [], gems: [], itemMods: [] }), [])
  assert.deepEqual(wr.waystoneWarnings(lines, null), [])
})

test('poe2 map mod presets: texts and search snippets each find exactly their waystone mod', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const file = fileURLToPath(new URL('../renderer/public/data/poe2/en/stats.ndjson', import.meta.url))
  const mods = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const d = JSON.parse(line)
    if (!(d.fromAreaMods || String(d.id ?? '').startsWith('map_'))) continue
    for (const m of d.matchers) mods.push({ ref: d.ref, text: m.string.replace(/#/g, '10') })
  }
  for (const p of mm.MAP_MOD_PRESETS_POE2) {
    const byText = mods.filter(m => mm.entryRegex(p.text).test(m.text))
    assert.ok(byText.length, `${p.label}: no waystone mod has "${p.text}"`)
    const refs = new Set(mods.filter(m => new RegExp(p.search, 'i').test(m.text)).map(m => m.ref))
    const want = new Set(byText.map(m => m.ref))
    for (const r of refs) assert.ok(want.has(r), `${p.label}: search "${p.search}" also matches "${r}"`)
    assert.ok(p.search.length <= 20)
  }
  assert.equal(mm.mapModPresets('poe2'), mm.MAP_MOD_PRESETS_POE2)
  assert.equal(mm.mapModPresets('poe1'), mm.MAP_MOD_PRESETS)
  assert.equal(mm.presetLabel('damage as extra fire'), 'Extra fire damage')
})
