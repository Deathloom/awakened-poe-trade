// Deathloom fork (Content value, 3 Dec 2026): Inscribed Ultimatum check + Content value list.
import test from 'node:test'
import assert from 'node:assert/strict'

const cv = await import('./.build/content-value.mjs')
const u = await import('./.build/ultimatum.mjs')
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
    { ns: 'ITEM', name: 'Vaal Orb', chaos: 2 }
  ]
  const def = cv.CONTENT_TABLES.poe2.find(d => d.id === 'essence')
  const rows = cv.valueRows(def, E)
  assert.deepEqual(rows.map(r => r.id).sort(), ['corrupt-delirium', 'greater-battle', 'perfect-battle'])
  assert.equal(rows.find(r => r.id === 'corrupt-delirium').profit, 28)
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
