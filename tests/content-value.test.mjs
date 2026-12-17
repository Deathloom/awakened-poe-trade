// Deathloom fork (Content value, 3 Dec 2026): Inscribed Ultimatum check + Content value list.
import test from 'node:test'
import assert from 'node:assert/strict'

const cv = await import('./.build/content-value.mjs')
const u = await import('./.build/ultimatum.mjs')
const d = await import('./.build/delirium.mjs')
const e = await import('./.build/essence.mjs')
const b = await import('./.build/blight.mjs')
const { readFileSync } = await import('node:fs')

const L = [
  { ns: 'ITEM', name: 'Divine Orb', chaos: 200 },
  { ns: 'ITEM', name: 'Chaos Orb', chaos: 1 },
  { ns: 'DIVINATION_CARD', name: 'The Patient', chaos: 5 },
  { ns: 'DIVINATION_CARD', name: 'Broken Truce', chaos: 2 },
  { ns: 'UNIQUE', name: "Tukohama's Fortress", chaos: 30 },
  { ns: 'UNIQUE', name: 'Mageblood', chaos: 40000 },
  { ns: 'UNIQUE', name: 'Mageblood', chaos: 60000, variant: 'relic' },
  { ns: 'UNIQUE', name: 'Stormshroud', chaos: 300 }
]

const text = (sac, reward, extra = []) => [
  'Item Class: Inscribed Ultimatum',
  'Rarity: Normal',
  'Inscribed Ultimatum',
  '--------',
  'Challenge: Survive',
  'Area Level: 83',
  `Requires Sacrifice: ${sac}`,
  `Reward: ${reward}`,
  '--------',
  ...extra,
  '--------',
  'Item Level: 83'
].join('\n')

test('ultimatum: reads sacrifice, reward, area level, tier and mods', () => {
  const p = u.parseInscribedUltimatum(text('Chaos Orb x10', 'Doubles sacrificed Currency', ['200% more Monster Life', '50% increased Monster Damage', 'Choking Miasma III', 'Ruin II', 'Hindering Flasks']))
  assert.equal(p.areaLevel, 83)
  assert.deepEqual(p.sacrifice, { name: 'Chaos Orb', qty: 10 })
  assert.deepEqual(p.reward, { kind: 'currency' })
  assert.equal(p.monsterLife, 200)
  assert.deepEqual(p.mods, ['Choking Miasma III', 'Ruin II', 'Hindering Flasks'])
  assert.equal(u.parseInscribedUltimatum('Rarity: Normal\nDivine Orb'), null)
})

test('ultimatum: doubled stack counts in full, unique = reward − sacrifice', () => {
  const cur = u.valueInscribedUltimatum(u.parseInscribedUltimatum(text('Divine Orb x4', 'Doubles sacrificed Currency')), L)
  assert.equal(cur.sacrifice, 800)
  assert.equal(cur.reward, 1600)
  assert.equal(cur.profit, 800)
  assert.equal(cur.verdict, 'worth')
  const cards = u.valueInscribedUltimatum(u.parseInscribedUltimatum(text('The Patient x3', 'Doubles sacrificed Divination Cards')), L)
  assert.equal(cards.profit, 15)
  const uniq = u.valueInscribedUltimatum(u.parseInscribedUltimatum(text('Broken Truce x3', "Tukohama's Fortress")), L)
  assert.equal(uniq.reward, 30)
  assert.equal(uniq.sacrifice, 6)
  assert.equal(uniq.profit, 24)
  const bad = u.valueInscribedUltimatum(u.parseInscribedUltimatum(text('Stormshroud', "Tukohama's Fortress")), L)
  assert.equal(bad.verdict, 'skip')
})

test('ultimatum: mirror and unpriced items say check', () => {
  const m = u.parseInscribedUltimatum(text('Mirrorable, Rare Item', 'Item and Mirrored Copy'))
  assert.equal(m.sacrifice.rare, true)
  const v = u.valueInscribedUltimatum(m, L)
  assert.equal(v.verdict, 'check')
  assert.equal(v.profit, null)
  const n = u.valueInscribedUltimatum(u.parseInscribedUltimatum(text('Unknown Thing x2', 'Doubles sacrificed Currency')), L)
  assert.equal(n.verdict, 'check')
  assert.match(n.note, /Unknown Thing/)
})

test('ultimatum: mod flags follow the build', () => {
  assert.equal(u.ultimatumModFlag('Ruin III', null).danger, true)
  assert.equal(u.ultimatumModFlag('Ruin III', null).general, true)
  const t = { melee: true, spell: false, cooldown: false, charges: false, auras: 0, leech: false, regen: false, curseImmune: true, elemental: false, physical: true, res: {} }
  assert.equal(u.ultimatumModFlag('Lessened Reach II', t).danger, true)
  assert.equal(u.ultimatumModFlag('Lessened Reach II', { ...t, melee: false }).danger, false)
  assert.equal(u.ultimatumModFlag('Some New Mod', t), null)
})

test('content value: rows priced, sorted by profit, unpriced last', () => {
  const rows = cv.valueRows(u.ULTIMATUM_CONTENT, L)
  const div8 = rows.find(r => r.id === 'div8')
  assert.equal(div8.profit, 1600)
  assert.equal(rows.find(r => r.id === 'mageblood').rewardValue, 40000)
  const sorted = cv.sortContentRows(rows, 'profit')
  assert.equal(sorted[0].id, 'mageblood')
  assert.equal(sorted.at(-1).profit, null)
  assert.ok(cv.filterContentRows(rows, 'divine').every(r => /divine/i.test(r.label + r.howTo)))
  assert.ok(!cv.CONTENT_TABLES.poe2.some(d => d.id === 'ultimatum'))
  for (const g of ['poe1', 'poe2']) assert.ok(cv.CONTENT_TABLES[g].some(d => d.id === 'delirium'), g)
  assert.ok(cv.CONTENT_TABLES.poe2.some(d => d.id === 'essence'))
  assert.equal(cv.CONTENT_TABLES.poe1[0].id, 'ultimatum')
  for (const r of u.ULTIMATUM_CONTENT.rows) assert.ok(r.howTo.length > 20, r.id)
})

test('essence: PoE1 drops, 3 Shrieking → Deafening upgrade, corrupt-only rows', () => {
  const E = [
    { ns: 'ITEM', name: 'Deafening Essence of Greed', chaos: 10 },
    { ns: 'ITEM', name: 'Shrieking Essence of Greed', chaos: 2 },
    { ns: 'ITEM', name: 'Deafening Essence of Misery', chaos: 50 },
    { ns: 'ITEM', name: 'Essence of Hysteria', chaos: 40 },
    { ns: 'ITEM', name: 'Remnant of Corruption', chaos: 1 },
    { ns: 'ITEM', name: 'Screaming Essence of Greed', chaos: 1 }
  ]
  const def = cv.CONTENT_TABLES.poe1.find(d => d.id === 'essence')
  const rows = cv.valueRows(def, E)
  assert.equal(rows.find(r => r.id === 'drop-greed').profit, 10)
  assert.equal(rows.find(r => r.id === 'up-greed').profit, 4)
  const misery = rows.find(r => r.id === 'drop-misery')
  assert.equal(misery.tier, 'corrupt')
  assert.equal(misery.profit, 49)
  assert.ok(misery.costNote)
  assert.equal(rows.find(r => r.id === 'corrupt-hysteria').profit, 39)
  assert.equal(rows.length, 4)
  assert.equal(cv.sortContentRows(rows, 'profit')[0].id, 'drop-misery')
  for (const r of rows) assert.ok(r.howTo.length > 20, r.id)
})

test('essence: PoE2 Greater / Perfect drops and corrupted essences', () => {
  const E = [
    { ns: 'ITEM', name: 'Perfect Essence of Battle', chaos: 5 },
    { ns: 'ITEM', name: 'Greater Essence of Battle', chaos: 1 },
    { ns: 'ITEM', name: 'Essence of Battle', chaos: 0.2 },
    { ns: 'ITEM', name: 'Lesser Essence of Battle', chaos: 0.1 },
    { ns: 'ITEM', name: 'Essence of Delirium', chaos: 30 },
    { ns: 'ITEM', name: 'Essence of the Abyss', chaos: 4 },
    { ns: 'ITEM', name: 'Vaal Orb', chaos: 2 }
  ]
  const def = cv.CONTENT_TABLES.poe2.find(d => d.id === 'essence')
  const rows = cv.valueRows(def, E)
  assert.deepEqual(rows.map(r => r.id).sort(), ['abyss', 'corrupt-delirium', 'greater-battle', 'perfect-battle'])
  assert.equal(rows.find(r => r.id === 'corrupt-delirium').profit, 28)
  // the Abyss essence is not a Vaal Orb corruption: no Vaal cost
  const abyss = rows.find(r => r.id === 'abyss')
  assert.equal(abyss.costNote, undefined)
  assert.equal(abyss.profit, 4)
  assert.equal(e.poe1EssenceRows([]).length, 0)
})

test('breach: both games, stone vs splinters and blessing upgrades priced', () => {
  const p1 = cv.CONTENT_TABLES.poe1.find(d => d.id === 'breach')
  const p2 = cv.CONTENT_TABLES.poe2.find(d => d.id === 'breach')
  assert.ok(p1 && p2)
  assert.equal(p1.game, 'poe1')
  assert.equal(p2.game, 'poe2')
  for (const d of [p1, p2]) {
    assert.equal(new Set(d.rows.map(r => r.id)).size, d.rows.length, 'unique row ids')
    assert.ok(d.rows.every(r => r.howTo && r.reward.length))
  }
  const prices = [
    { ns: 'ITEM', name: "Chayula's Breachstone", chaos: 150 },
    { ns: 'ITEM', name: 'Splinter of Chayula', chaos: 2 },
    { ns: 'ITEM', name: 'Blessing of Xoph', chaos: 10 },
    { ns: 'UNIQUE', name: "Xoph's Heart", chaos: 5 },
    { ns: 'UNIQUE', name: "Xoph's Blood", chaos: 40 }
  ]
  const rows = cv.valueRows(p1, prices)
  const chay = rows.find(r => r.id === 'stone-chayula')
  assert.equal(chay.profit, 150 - 200)
  const blood = rows.find(r => r.id === 'bless-xoph-s-blood')
  assert.equal(blood.costValue, 15)
  assert.equal(blood.profit, 25)
  assert.equal(cv.sortContentRows(rows, 'profit')[0].id, 'bless-xoph-s-blood')
  const r2 = cv.valueRows(p2, [{ ns: 'ITEM', name: 'Breachstone', chaos: 30 }, { ns: 'ITEM', name: 'Breach Splinter', chaos: 0.2 }])
  assert.equal(r2.find(r => r.id === 'stone').profit, 30 - 60)
})

test('delirium poe1: one row per listed orb + simulacrum combine', () => {
  const items = [
    { ns: 'ITEM', category: 'delirium-orbs', name: "Diviner's Delirium Orb", chaos: 20 },
    { ns: 'ITEM', category: 'delirium-orbs', name: 'Threaded Delirium Orb', chaos: 5 },
    { ns: 'ITEM', category: 'delirium-orbs', name: 'Threaded Delirium Orb', chaos: 7 },
    { ns: 'ITEM', category: 'fragments', name: 'Simulacrum Splinter', chaos: 0.5 },
    { ns: 'ITEM', category: 'fragments', name: 'Simulacrum', chaos: 180 },
    { ns: 'ITEM', category: 'currency', name: 'Chaos Orb', chaos: 1 }
  ]
  const rows = cv.valueRows(d.DELIRIUM_POE1, items)
  assert.equal(rows.filter(r => /Delirium Orb$/.test(r.label)).length, 2)
  assert.equal(rows.find(r => r.id === 'simulacrum-combine').profit, 30)
  assert.equal(rows.find(r => r.id === 'simulacrum-splinters').rewardValue, 150)
  assert.equal(cv.sortContentRows(rows, 'profit')[0].id, 'simulacrum-splinters')
  assert.equal(rows.find(r => r.label === 'Threaded Delirium Orb').rewardValue, 5)
  for (const r of rows) assert.ok(r.howTo.length > 20, r.id)
})

test('delirium poe2: emotions, upgrade rows within a family, no verisium', () => {
  const items = [
    { ns: 'ITEM', category: 'liquid-emotions', name: 'Diluted Liquid Ire', chaos: 1 },
    { ns: 'ITEM', category: 'liquid-emotions', name: 'Diluted Liquid Guilt', chaos: 4 },
    { ns: 'ITEM', category: 'liquid-emotions', name: 'Liquid Paranoia', chaos: 9 },
    { ns: 'ITEM', category: 'liquid-emotions', name: 'Ancient Diluted Liquid Ire', chaos: 2 },
    { ns: 'ITEM', category: 'liquid-emotions', name: 'Potent Liquid Contempt', chaos: 50 },
    { ns: 'ITEM', category: 'liquid-emotions', name: 'Liquid Verisium', chaos: 3 },
    { ns: 'ITEM', category: 'fragments', name: 'Simulacrum Splinter', chaos: 0.1 },
    { ns: 'ITEM', category: 'fragments', name: 'Simulacrum', chaos: 20 }
  ]
  const rows = cv.valueRows(d.DELIRIUM_POE2, items)
  const ups = rows.filter(r => r.tier === 'upgrade')
  // Ire → Guilt only: Greed isn't listed, Ancient Guilt isn't listed
  assert.deepEqual(ups.map(r => r.label), ['Upgrade 3 Diluted Liquid Ire → Diluted Liquid Guilt'])
  assert.equal(ups[0].profit, 1)
  assert.ok(!rows.some(r => /Verisium/.test(r.label)))
  assert.equal(rows.find(r => r.label === 'Ancient Diluted Liquid Ire').tier, 'ancient')
  assert.equal(rows.find(r => r.id === 'simulacrum-combine').profit, -10)
  assert.equal(cv.sortContentRows(rows, 'profit')[0].label, 'Potent Liquid Contempt')
})

test('blight: oils priced, top maps from poe.ninja lists, anoints cost their oils', () => {
  const B = [
    { ns: 'ITEM', name: 'Golden Oil', chaos: 50, type: 'Oil' },
    { ns: 'ITEM', name: 'Silver Oil', chaos: 10, type: 'Oil' },
    { ns: 'ITEM', name: 'Blight-ravaged Toxic Sewer Map', chaos: 30, type: 'BlightRavagedMap' },
    { ns: 'ITEM', name: 'Blight-ravaged Toxic Sewer Map', chaos: 20, type: 'BlightRavagedMap', variant: 'T16' },
    { ns: 'ITEM', name: 'Blighted Waste Pool Map', chaos: 3, type: 'BlightedMap' },
    { ns: 'ITEM', name: 'Blighted Core Map', chaos: 8, type: 'BlightedMap' }
  ]
  assert.ok(cv.CONTENT_TABLES.poe1.some(d => d.id === 'blight'))
  const rows = cv.valueRows(b.BLIGHT_CONTENT, B)
  assert.equal(rows.find(r => r.id === 'oil:Golden Oil').profit, 50)
  const ravaged = rows.filter(r => r.tier === 'Ravaged')
  assert.equal(ravaged.length, 1)
  assert.equal(ravaged[0].rewardValue, 20)
  const blighted = rows.filter(r => r.tier === 'Blighted').map(r => r.label)
  assert.deepEqual(blighted, ['Blighted Core Map', 'Blighted Waste Pool Map'])
  const whispers = rows.find(r => r.id === 'anoint:Whispers of Doom')
  assert.equal(whispers.costValue, 150)
  assert.equal(whispers.profit, null)
  assert.equal(cv.sortContentRows(rows, 'profit')[0].id, 'oil:Golden Oil')
  assert.ok(cv.filterContentRows(rows, 'whispers').every(r => r.id === 'anoint:Whispers of Doom'))
  for (const r of rows) assert.ok(r.howTo.length > 20, r.id)
})

test('blight: anoint recipes match the game data', () => {
  const OILS = ['Prismatic Oil', ...b.BLIGHT_OILS]
  const recipes = new Map()
  for (const line of readFileSync(new URL('../renderer/public/data/en/stats.ndjson', import.meta.url), 'utf8').split('\n')) {
    if (!line.includes('"anointments"') || !line.includes('"Allocates ')) continue
    const s = JSON.parse(line)
    if (s.anointments.length !== 1) continue
    recipes.set(s.ref.slice('Allocates '.length), s.anointments[0].oils.split(',').map(Number).sort((x, y) => y - x).map(i => OILS[i]))
  }
  const anoints = b.BLIGHT_CONTENT.rows.filter(r => r.tier === 'Anoint')
  assert.ok(anoints.length >= 10)
  for (const r of anoints) {
    const notable = r.label.replace('Anoint ', '')
    const oils = recipes.get(notable)
    assert.ok(oils, notable)
    const got = r.cost.flatMap(c => Array(c.qty).fill(c.name)).sort()
    assert.deepEqual(got, [...oils].sort(), notable)
  }
})

test('verdictOf: one word per row, in divines', () => {
  assert.equal(cv.verdictOf({ profit: null }, 200), 'unknown')
  assert.equal(cv.verdictOf({ profit: 0 }, 200), 'skip')
  assert.equal(cv.verdictOf({ profit: -5 }, 200), 'skip')
  assert.equal(cv.verdictOf({ profit: 10 }, 200), 'small')
  assert.equal(cv.verdictOf({ profit: 40 }, 200), 'good')
  assert.equal(cv.verdictOf({ profit: 200 }, 200), 'great')
  // no divine rate yet: 150 chaos stands in for one
  assert.equal(cv.verdictOf({ profit: 150 }, null), 'great')
})

test('shared button/tab styles load with every window, not only with menus', () => {
  const css = readFileSync(new URL('../renderer/src/web/ui-shared.css', import.meta.url), 'utf8')
  assert.match(css, /\.ui-tab-on/)
  assert.match(css, /\.ui-btn\s*\{/)
  const appearance = readFileSync(new URL('../renderer/src/web/appearance.ts', import.meta.url), 'utf8')
  assert.match(appearance, /import '\.\/ui-shared\.css'/)
  const menu = readFileSync(new URL('../renderer/src/web/ui/UiMenu.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(menu, /\.ui-tab\s*\{/)
})

// Deathloom fork (item type tags, 3 Dec 2026)
const k = await import('./.build/item-kind.mjs')

test('item kind: from poe.ninja category, then type, then namespace (PoE1 + PoE2)', () => {
  assert.equal(k.itemKindOf({ ns: 'ITEM', category: 'currency' }), 'currency')
  assert.equal(k.itemKindOf({ ns: 'ITEM', category: 'oils' }), 'oil')
  assert.equal(k.itemKindOf({ ns: 'ITEM', category: 'blighted-maps' }), 'map')
  assert.equal(k.itemKindOf({ ns: 'ITEM', category: 'liquid-emotions' }), 'delirium')
  assert.equal(k.itemKindOf({ ns: 'ITEM', category: 'breach-catalyst' }), 'catalyst')
  assert.equal(k.itemKindOf({ ns: 'UNIQUE', category: 'unique-maps' }), 'unique')
  assert.equal(k.itemKindOf({ ns: 'ITEM', type: 'Fossil' }), 'fossil')
  assert.equal(k.itemKindOf({ ns: 'DIVINATION_CARD' }), 'card')
  assert.equal(k.itemKindOf({ ns: 'UNIQUE' }), 'unique')
  assert.equal(k.itemKindOf({ ns: 'ITEM', category: 'something-new' }), 'other')
  assert.equal(k.itemKindOf(null), 'other')
  // every kind has a label and a colour
  for (const info of Object.values(k.ITEM_KINDS)) assert.match(info.rgb, /^\d+ \d+ \d+$/)
  assert.deepEqual(k.kindCounts(['unique', 'currency', 'unique']), [{ kind: 'currency', count: 1 }, { kind: 'unique', count: 2 }])
})

test('content value rows carry an item type and filter by it', () => {
  const ult = cv.CONTENT_TABLES.poe1.find(d => d.id === 'ultimatum') ?? cv.CONTENT_TABLES.poe1[0]
  const rows = cv.valueRows(ult, L)
  const byId = Object.fromEntries(rows.map(r => [r.id, r.kind]))
  assert.equal(byId.mageblood, 'unique')
  assert.equal(byId.div8, 'currency')
  assert.equal(byId.patient, 'card')
  assert.equal(byId.mirror, 'rare')
  assert.ok(cv.filterContentRows(rows, '', 'card').every(r => r.kind === 'card'))
  assert.ok(cv.filterContentRows(rows, 'div card').some(r => r.id === 'patient'))
  for (const def of [...cv.CONTENT_TABLES.poe1, ...cv.CONTENT_TABLES.poe2]) {
    for (const r of cv.valueRows(def, L)) assert.ok(k.ITEM_KINDS[r.kind], `${def.id} ${r.id}`)
  }
  const anoint = cv.valueRows(b.BLIGHT_CONTENT, L).find(r => r.id.startsWith('anoint:'))
  assert.equal(anoint.kind, 'anoint')
})

test('item kind: unpriced items guessed from their name', () => {
  assert.equal(k.itemKindByName('Sepia Oil'), 'oil')
  assert.equal(k.itemKindByName('Deafening Essence of Greed'), 'essence')
  assert.equal(k.itemKindByName('Essence of Hysteria'), 'essence')
  assert.equal(k.itemKindByName('Splinter of Xoph'), 'fragment')
  assert.equal(k.itemKindByName("Xoph's Breachstone"), 'fragment')
  assert.equal(k.itemKindByName('Fine Delirium Orb'), 'delirium')
  assert.equal(k.itemKindByName('Divine Orb'), 'currency')
  assert.equal(k.itemKindByName('Headhunter'), 'other')
  const blight = cv.valueRows(b.BLIGHT_CONTENT, [])
  assert.equal(blight.find(r => r.id === 'oil:Golden Oil').kind, 'oil')
})

test('heist: PoE1 only, replicas from the unique lists, experimented bases, no price for blueprints', () => {
  const h = cv.CONTENT_TABLES.poe1.find(d => d.id === 'heist')
  assert.ok(h)
  assert.ok(!cv.CONTENT_TABLES.poe2.some(d => d.id === 'heist'))
  assert.equal(new Set(h.rows.map(r => r.id)).size, h.rows.length, 'unique row ids')
  assert.equal(h.rows.filter(r => r.id.startsWith('exp-')).length, 40)
  assert.ok(h.rows.every(r => r.howTo.length > 20 && (r.reward.length || r.rewardNote)))
  const prices = [
    { ns: 'ITEM', name: "Rogue's Marker", chaos: 0.05, type: 'Currency' },
    { ns: 'ITEM', name: 'Cogwork Ring', chaos: 3, type: 'BaseType' },
    { ns: 'ITEM', name: 'Cogwork Ring', chaos: 90, variant: '86', type: 'BaseType' },
    { ns: 'UNIQUE', name: 'Replica Farrul\'s Fur', chaos: 900, type: 'UniqueArmour' },
    { ns: 'UNIQUE', name: 'Replica Dragonfang\'s Flight', chaos: 400, type: 'UniqueAccessory' },
    { ns: 'UNIQUE', name: 'Farrul\'s Fur', chaos: 50, type: 'UniqueArmour' }
  ]
  const rows = cv.valueRows(h, prices)
  assert.equal(rows.find(r => r.id === 'exp-cogwork-ring').rewardValue, 3)
  assert.equal(rows.find(r => r.id === 'exp-cogwork-ring').kind, 'base')
  const reps = rows.filter(r => r.tier === 'Replica')
  assert.deepEqual(reps.map(r => r.label), ['Replica Farrul\'s Fur', 'Replica Dragonfang\'s Flight'])
  assert.ok(reps.every(r => r.kind === 'unique'))
  assert.equal(rows.find(r => r.id === 'blueprint').profit, null)
  assert.equal(cv.sortContentRows(rows, 'profit')[0].label, 'Replica Farrul\'s Fur')
})

test('expedition: both games, artifacts name their vendor, whole-list rows skip named items', () => {
  const p1 = cv.CONTENT_TABLES.poe1.find(d => d.id === 'expedition')
  const p2 = cv.CONTENT_TABLES.poe2.find(d => d.id === 'expedition')
  assert.ok(p1 && p2)
  for (const d of [p1, p2]) {
    assert.equal(new Set(d.rows.map(r => r.id)).size, d.rows.length, 'unique row ids')
    assert.ok(d.rows.every(r => r.howTo.length > 20 && r.reward.length))
  }
  assert.equal(p1.rows.filter(r => r.id.startsWith('art-')).length, 16)
  assert.equal(p1.rows.find(r => r.id === 'art-exceptional-black-scythe-artifact').tier, 'Tujen')
  assert.match(p1.rows.find(r => r.id === 'refresh-exotic-coinage').howTo, /Tujen/)
  const prices = [
    { ns: 'ITEM', name: 'Exotic Coinage', chaos: 4, type: 'Artifact' },
    { ns: 'ITEM', name: 'Grand Black Scythe Artifact', chaos: 0.1, type: 'Artifact' },
    { ns: 'ITEM', name: 'Some New Artifact', chaos: 2, type: 'Artifact' }
  ]
  const rows = cv.valueRows(p1, prices)
  assert.equal(rows.filter(r => r.reward[0]?.name === 'Exotic Coinage').length, 1, 'named row only')
  assert.ok(rows.some(r => r.label === 'Some New Artifact'))
  assert.equal(cv.sortContentRows(rows, 'profit')[0].label, 'Exotic Coinage')
  const r2 = cv.valueRows(p2, [{ ns: 'ITEM', name: 'Exotic Coinage', chaos: 1, type: 'Expedition' }, { ns: 'ITEM', name: 'Expedition Logbook', chaos: 5, type: 'Expedition' }])
  assert.equal(r2.find(r => r.id === 'logbook').rewardValue, 5)
  assert.equal(r2.length, p2.rows.length)
})

// Content value wave 2 (3 Dec 2026): Legion (PoE1) and Ritual (PoE1 + PoE2)
const lg = await import('./.build/legion.mjs')
const rt = await import('./.build/ritual.mjs')

test('legion: PoE1 only, emblem = 100 splinters, one jewel per general, incubators from ninja', () => {
  assert.ok(cv.CONTENT_TABLES.poe1.some(d => d.id === 'legion'))
  assert.ok(!cv.CONTENT_TABLES.poe2.some(d => d.id === 'legion'))
  assert.equal(lg.LEGION_FACTIONS.length, 5)
  assert.equal(new Set(lg.LEGION_FACTIONS.map(f => f[3])).size, 5)
  const items = [
    { ns: 'ITEM', name: 'Timeless Karui Splinter', chaos: 0.5, type: 'Fragment', category: 'fragments' },
    { ns: 'ITEM', name: 'Timeless Karui Emblem', chaos: 60, type: 'Fragment', category: 'fragments' },
    { ns: 'UNIQUE', name: 'Lethal Pride', chaos: 20, type: 'UniqueJewel', category: 'unique-jewels' },
    { ns: 'UNIQUE', name: 'Lethal Pride', chaos: 500, variant: 'seed', type: 'UniqueJewel', category: 'unique-jewels' },
    ...Array.from({ length: 12 }, (_, i) => ({ ns: 'ITEM', name: `Incubator ${i}`, chaos: i + 1, type: 'Incubator', category: 'incubators' }))
  ]
  const rows = cv.valueRows(lg.LEGION_CONTENT, items)
  const karui = rows.find(r => r.id === 'emblem-karui')
  assert.equal(karui.costValue, 50)
  assert.equal(karui.profit, 10)
  assert.equal(rows.find(r => r.id === 'jewel-lethal-pride').rewardValue, 20)
  const inc = rows.filter(r => r.id.startsWith('Incubator:'))
  assert.equal(inc.length, 10)
  assert.equal(inc[0].label, 'Incubator 11')
})

test('ritual: omens from the live list (PoE1 + PoE2), vessel rows PoE1 only', () => {
  for (const g of ['poe1', 'poe2']) assert.ok(cv.CONTENT_TABLES[g].some(d => d.id === 'ritual'), g)
  const items = [
    { ns: 'ITEM', name: 'Omen of Amelioration', chaos: 300, category: 'omens', type: 'Omen' },
    { ns: 'ITEM', name: 'Omen of Amelioration', chaos: 400, category: 'omens', type: 'Omen' },
    { ns: 'ITEM', name: 'Ritual Splinter', chaos: 0.2, category: 'fragments', type: 'Fragment' },
    { ns: 'ITEM', name: 'Ritual Vessel', chaos: 30, category: 'fragments', type: 'Fragment' },
    { ns: 'ITEM', name: 'Chaos Orb', chaos: 1, category: 'currency', type: 'Currency' }
  ]
  const r1 = cv.valueRows(rt.RITUAL_CONTENT_POE1, items)
  assert.deepEqual(r1.filter(r => r.id.startsWith('omen-')).map(r => r.label), ['Omen of Amelioration'])
  assert.equal(r1.find(r => r.id === 'omen-omen-of-amelioration').rewardValue, 300)
  assert.equal(r1.find(r => r.id === 'vessel-combine').profit, 10)
  assert.equal(r1.find(r => r.id === 'vessel-combine').kind, 'fragment')
  const r2 = cv.valueRows(rt.RITUAL_CONTENT_POE2, items)
  assert.deepEqual(r2.map(r => r.label), ['Omen of Amelioration'])
  assert.equal(r2[0].kind, 'omen')
})

// Content value wave 2 (3 Dec 2026): Bestiary, Harvest, Betrayal (PoE1 only)
test('wave 2: Bestiary top beasts, Harvest lifeforce + swaps, Betrayal cards', async () => {
  const be = await import('./.build/bestiary.mjs')
  const h = await import('./.build/harvest.mjs')
  const bt = await import('./.build/betrayal.mjs')
  for (const id of ['bestiary', 'harvest', 'betrayal']) {
    assert.ok(cv.CONTENT_TABLES.poe1.some(d => d.id === id), id)
    assert.ok(!cv.CONTENT_TABLES.poe2.some(d => d.id === id), id)
  }
  const I = [
    { ns: 'CAPTURED_BEAST', name: 'Craicic Chimeral', chaos: 80, type: 'Beast', category: 'beasts' },
    { ns: 'CAPTURED_BEAST', name: 'Fenumal Plagued Arachnid', chaos: 50, type: 'Beast', category: 'beasts' },
    { ns: 'ITEM', name: 'Vivid Crystallised Lifeforce', chaos: 0.02, category: 'currency' },
    { ns: 'ITEM', name: 'Wild Crystallised Lifeforce', chaos: 0.01, category: 'currency' },
    { ns: 'ITEM', name: 'Primal Crystallised Lifeforce', chaos: 0.01, category: 'currency' },
    { ns: 'ITEM', name: 'Dense Fossil', chaos: 2, category: 'fossils' },
    { ns: 'ITEM', name: 'Fractured Fossil', chaos: 40, category: 'fossils' },
    { ns: 'ITEM', name: 'Pristine Fossil', chaos: 8, category: 'fossils' },
    { ns: 'ITEM', name: 'Veiled Chaos Orb', chaos: 10, category: 'currency' },
    { ns: 'DIVINATION_CARD', name: 'The Fool', chaos: 3 }
  ]
  const beasts = cv.valueRows(be.BESTIARY_CONTENT, I)
  assert.deepEqual(beasts.filter(r => r.tier === 'Beast').map(r => r.label), ['Craicic Chimeral', 'Fenumal Plagued Arachnid'])
  assert.equal(beasts.find(r => r.id === 'craft:split').costValue, 50)
  assert.equal(beasts.find(r => r.tier === 'Beast').kind, 'beast')

  const hv = cv.valueRows(h.HARVEST_CONTENT, I)
  const vivid = hv.find(r => r.id === 'lf:Vivid Crystallised Lifeforce')
  assert.ok(Math.abs(vivid.rewardValue - 20) < 1e-9)
  const gamble = hv.find(r => r.id === 'craft:card-gamble')
  assert.ok(Math.abs(gamble.costValue - 40) < 1e-9)
  assert.equal(gamble.profit, null)
  const swap = hv.find(r => r.id === 'swap:fossil')
  assert.equal(swap.label, 'Swap Dense Fossil → random Fossil')
  assert.ok(Math.abs(swap.profit - (24 - 2)) < 1e-9) // average of 40 and 8, minus 2
  assert.equal(swap.kind, 'fossil')
  // fewer than 3 listed → no swap row
  assert.ok(!hv.some(r => r.id === 'swap:catalyst'))

  const bet = cv.valueRows(bt.BETRAYAL_CONTENT, I)
  assert.equal(bet.find(r => r.id === 'veiled-chaos').rewardValue, 10)
  assert.equal(bet.find(r => r.id === 'card:The Fool').kind, 'card')
  assert.equal(bet.find(r => r.id === 'bench:vorici').profit, null)
})

// Content value wave 3 (4 Dec 2026): Abyss (PoE1 + PoE2), Delve, Incursion, Strongboxes (PoE1)
test('wave 3: Abyss both games, Delve fossils, Incursion vial upgrades, Strongbox cards', async () => {
  const ab = await import('./.build/abyss.mjs')
  const dv = await import('./.build/delve.mjs')
  const inc = await import('./.build/incursion.mjs')
  const sb = await import('./.build/strongbox.mjs')
  for (const id of ['abyss', 'delve', 'incursion', 'strongbox']) assert.ok(cv.CONTENT_TABLES.poe1.some(d => d.id === id), id)
  assert.ok(cv.CONTENT_TABLES.poe2.some(d => d.id === 'abyss'))
  for (const id of ['delve', 'incursion', 'strongbox']) assert.ok(!cv.CONTENT_TABLES.poe2.some(d => d.id === id), id)
  for (const def of [ab.ABYSS_CONTENT_POE1, ab.ABYSS_CONTENT_POE2, dv.DELVE_CONTENT, inc.INCURSION_CONTENT, sb.STRONGBOX_CONTENT]) {
    assert.equal(new Set(def.rows.map(r => r.id)).size, def.rows.length, `${def.id} unique row ids`)
    assert.ok(def.rows.every(r => r.howTo.length > 20 && (r.reward.length || r.rewardNote)), def.id)
  }
  const I = [
    { ns: 'UNIQUE', name: 'Lightpoacher', chaos: 90, type: 'UniqueArmour', category: 'unique-armours' },
    { ns: 'ITEM', name: 'Gnawed Jawbone', chaos: 1, type: 'Abyss', category: 'abyssal-bones' },
    { ns: 'ITEM', name: 'Ancient Collarbone', chaos: 40, type: 'Abyss', category: 'abyssal-bones' },
    ...Array.from({ length: 25 }, (_, i) => ({ ns: 'ITEM', name: `Fossil ${i}`, chaos: i + 1, type: 'Fossil', category: 'fossils' })),
    { ns: 'ITEM', name: 'Primitive Chaotic Resonator', chaos: 2, type: 'Resonator', category: 'resonators' },
    { ns: 'UNIQUE', name: 'Soul Catcher', chaos: 5, type: 'UniqueFlask', category: 'unique-flasks' },
    { ns: 'UNIQUE', name: 'Soul Ripper', chaos: 60, type: 'UniqueFlask', category: 'unique-flasks' },
    { ns: 'ITEM', name: 'Vial of Sacrifice', chaos: 15, type: 'Vial', category: 'vials' },
    { ns: 'TEMPLE', name: 'Chronicle of Atzoatl', chaos: 30, type: 'IncursionTemple', category: 'temples' },
    { ns: 'TEMPLE', name: 'Chronicle of Atzoatl', chaos: 900, variant: 'Locus of Corruption (Tier 3)', type: 'IncursionTemple', category: 'temples' },
    { ns: 'DIVINATION_CARD', name: 'The Risk', chaos: 4 }
  ]
  const a1 = cv.valueRows(ab.ABYSS_CONTENT_POE1, I)
  assert.equal(a1.find(r => r.id === 'unique:Lightpoacher').kind, 'unique')
  assert.equal(a1.find(r => r.id === 'abyss-jewel').profit, null)
  const a2 = cv.valueRows(ab.ABYSS_CONTENT_POE2, I)
  const bones = a2.filter(r => r.tier === 'Bone')
  assert.deepEqual(bones.map(r => r.label), ['Ancient Collarbone', 'Gnawed Jawbone'])
  assert.equal(bones[0].kind, 'currency')

  const d = cv.valueRows(dv.DELVE_CONTENT, I)
  const fossils = d.filter(r => r.tier === 'Fossil')
  assert.equal(fossils.length, 20)
  assert.equal(fossils[0].label, 'Fossil 24')
  assert.equal(fossils[0].kind, 'fossil')
  assert.equal(d.filter(r => r.tier === 'Resonator').length, 1)

  assert.equal(inc.VIAL_UPGRADES.length, 11)
  assert.equal(new Set(inc.VIAL_UPGRADES.map(v => v[0])).size, 9, '9 vials')
  const ir = cv.valueRows(inc.INCURSION_CONTENT, I)
  const ripper = ir.find(r => r.id === 'vial-soul-ripper')
  assert.equal(ripper.costValue, 20)
  assert.equal(ripper.profit, 40)
  const temple = ir.find(r => r.tier === 'Temple')
  assert.equal(temple.rewardValue, 30)
  assert.equal(temple.kind, 'map')

  const s = cv.valueRows(sb.STRONGBOX_CONTENT, I)
  assert.equal(s.find(r => r.id === 'card:The Risk').rewardValue, 4)
  assert.equal(s.find(r => r.id === 'box:unique').profit, null)
})

test('poe2 wave 4: socketables, unique tablets and relics come from poe.ninja lists', () => {
  const ids = cv.CONTENT_TABLES.poe2.map(d => d.id)
  for (const id of ['socketables', 'tablets', 'sekhemas']) assert.ok(ids.includes(id), id)
  assert.ok(!cv.CONTENT_TABLES.poe1.some(d => d.id === 'socketables'))
  const items = [
    { ns: 'ITEM', name: 'Greater Iron Rune', chaos: 3, type: 'Runes' },
    { ns: 'ITEM', name: 'Soul Core of Tacati', chaos: 40, type: 'SoulCores' },
    { ns: 'ITEM', name: 'Idol of Uldurn', chaos: 12, type: 'Idols' },
    { ns: 'ITEM', name: 'Exalted Orb', chaos: 1, type: 'Currency' }
  ]
  const def = cv.CONTENT_TABLES.poe2.find(d => d.id === 'socketables')
  const rows = cv.sortContentRows(cv.valueRows(def, items), 'profit')
  assert.deepEqual(rows.map(r => r.label), ['Soul Core of Tacati', 'Idol of Uldurn', 'Greater Iron Rune'])
  assert.deepEqual(rows.map(r => r.tier), ['Soul Core', 'Idol', 'Rune'])
  const relics = cv.valueRows(cv.CONTENT_TABLES.poe2.find(d => d.id === 'sekhemas'), [{ ns: 'UNIQUE', name: 'The Last Flame', chaos: 90, type: 'UniqueSanctumRelics' }])
  assert.equal(relics[0].profit, 90)
})

test('Conquerors: Forgemarks list priced from poe.ninja (idea 8)', () => {
  const all = cv.CONTENT_TABLES.poe2.find(d => d.id === 'conquerors')
  assert.ok(all, 'Conquerors entry in the PoE2 list')
  const items = [
    { name: 'Perfect Forgemark', chaos: 40, type: 'Forgemarks' },
    { name: 'Sanguar Resin', chaos: 2, type: 'Forgemarks' },
    { name: 'Divine Orb', chaos: 200, type: 'Currency' }
  ]
  const rows = cv.valueRows(all, items)
  assert.deepEqual(rows.map(r => r.reward[0].name), ['Perfect Forgemark', 'Sanguar Resin'])
})
