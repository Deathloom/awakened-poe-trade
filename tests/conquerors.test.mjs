// Deathloom fork (13 Dec 2026): PoE2 Conquerors of Wraeclast helper (counter maths,
// faction rows, castle plan order, saved state) and the bundled data file's shape.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const cq = await import('./.build/conquerors.mjs')
const { buildConquerors, plain } = await import('../tools/conquerors-build.mjs')

const here = dirname(fileURLToPath(import.meta.url))
const real = JSON.parse(readFileSync(join(here, '../renderer/public/data/poe2/conquerors.json'), 'utf8'))

// small hand-made data set: tags 0 Ranged 1 Melee 2 Beast 3 Undead 4 Human
const P = (i, id, extra = {}) => ({ i, id, name: id, text: null, tag: null, element: null, ...extra })
const T = (i, name, x) => ({ i, id: name, name, description: null, faction: 1, veterancy: 'Regular', power: 10, life: 1000, damage: 100, tags: [1], resist: [], vuln: [], props: [], from: null, bastionGold: 100, atlasGold: null, jade: null, ...x })
const d = {
  v: 1, patch: 'x', schemaCreatedAt: 0, fields: {},
  factions: [{ i: 0, id: 'None', name: 'None', castle: false }, { i: 1, id: 'A', name: 'A', castle: true }, { i: 2, id: 'B', name: 'B', castle: true }],
  tags: ['Ranged', 'Melee', 'Beast', 'Undead', 'Human'].map((n, i) => ({ i, id: n, name: n })),
  resistances: ['Fire', 'Cold', 'Lightning', 'Physical'],
  properties: [P(0, 'BlocksRanged', { tag: 0 }), P(1, 'EffectiveBeasts', { tag: 2, name: 'Effective against Beasts' }), P(2, 'DamageFire', { element: 'fire' }), P(3, 'Sturdy'), P(4, 'HitsTwice'), P(5, 'Intangible')],
  troops: [
    T(0, 'Archer', { tags: [0, 4] }),
    T(1, 'Shield', { props: [0], tags: [1, 4], faction: 2 }),
    T(2, 'Hunter', { props: [1] }),
    T(3, 'Bear', { tags: [2, 1], faction: 2 }),
    T(4, 'Pyro', { props: [2] }),
    T(5, 'Ice Golem', { vuln: [0], props: [3], faction: 2 }),
    T(6, 'Ghost', { props: [5], faction: 2 }),
    T(7, 'Hunter', { props: [1], veterancy: 'Elite' })
  ],
  advantages: [[7, 3]],
  battles: [{ i: 0, id: 'b', name: 'B', description: null, chapter: 1, step: 1, enemies: [{ troop: 3, n: 5, front: true, wave: 1 }] }],
  buildings: [
    { i: 0, id: 'b1', name: 'Barracks I', faction: 1, troop: null, description: null, cost: 100, requires: null, alsoLinked: [], resource: null, stats: [] },
    { i: 1, id: 'b2', name: 'Barracks II', faction: 1, troop: null, description: null, cost: 500, requires: 0, alsoLinked: [], resource: null, stats: [] },
    { i: 2, id: 'b3', name: 'Barracks III', faction: 1, troop: null, description: null, cost: 900, requires: 1, alsoLinked: [3], resource: null, stats: [] },
    { i: 3, id: 'm', name: 'Market', faction: 1, troop: null, description: null, cost: 50, requires: null, alsoLinked: [], resource: null, stats: [] }
  ],
  commanders: [],
  currencies: [
    { i: 0, name: 'Greater Forgemark', kind: 'forgemark', group: 'Weapons', itemClasses: ['Bows', 'Wands'], numbers: [0, 35], order: 2 },
    { i: 1, name: 'Forgemark', kind: 'forgemark', group: 'Weapons', itemClasses: ['Bows', 'Wands'], numbers: [64, 0], order: 1 },
    { i: 2, name: 'Forgemark', kind: 'forgemark', group: 'Armour', itemClasses: ['Helmets'], numbers: [64, 0], order: 4 }
  ]
}

test('conquerors: hit rules from the property texts', () => {
  const [archer, shield, hunter, bear, pyro, golem, ghost] = d.troops
  assert.equal(cq.hitMultiplier(d, archer, shield).mult, 0.25, 'Blocks Ranged: 75% less from ranged')
  assert.equal(cq.hitMultiplier(d, hunter, shield).mult, 1, 'melee is not blocked')
  assert.equal(cq.hitMultiplier(d, hunter, bear).mult, 2, 'Effective against Beasts')
  assert.equal(cq.hitMultiplier(d, pyro, golem).mult, 2, 'fire vs fire-vulnerable')
  assert.equal(cq.hitMultiplier(d, hunter, golem).mult, 0.5, 'Sturdy halves physical')
  assert.equal(cq.hitMultiplier(d, hunter, ghost).mult, 0.1, 'Intangible: 90% less physical')
  assert.equal(cq.hitMultiplier(d, pyro, ghost).mult, 1, 'Intangible only stops physical')
  assert.equal(cq.troopElement(d, pyro), 'fire')
  assert.equal(cq.troopElement(d, hunter), 'physical')
})

test('conquerors: one-on-one ratio and the game\'s advantage list', () => {
  const [, , hunter, bear] = d.troops
  const m = cq.matchup(d, hunter, bear)
  assert.equal(m.ratio, 2)
  assert.equal(m.listed, true, 'the Elite Hunter row is listed; same name counts')
  assert.equal(cq.matchup(d, bear, hunter).ratio, 0.5)
  assert.equal(cq.matchup(d, bear, hunter).listed, false)
})

test('conquerors: counter advice ranks the troop that wins the line-up first', () => {
  const adv = cq.counterAdvice(d, [3], cq.distinctTroops(d).filter(t => t.faction === 1))
  assert.equal(adv[0].troop.name, 'Hunter')
  // Intangible shrugs off the Bear's physical hits: 10 to 1
  assert.equal(cq.counterAdvice(d, [3], cq.distinctTroops(d))[0].troop.name, 'Ghost')
  assert.equal(adv[0].wins, 1)
  assert.deepEqual(adv[0].notes, ['Effective against Beasts'])
  assert.deepEqual(cq.counterAdvice(d, [], d.troops), [])
  assert.equal(cq.distinctTroops(d).filter(t => t.name === 'Hunter').length, 1)
  assert.equal(cq.distinctTroops(d).find(t => t.name === 'Hunter').veterancy, 'Regular')
})

test('conquerors: faction rows', () => {
  const rows = cq.factionRows(d)
  assert.deepEqual(rows.map(r => r.faction.name), ['A', 'B'])
  const a = rows[0]
  assert.equal(a.troops, 3)
  assert.deepEqual(a.effectiveAgainst, ['Beast'])
  assert.equal(a.buildCost, 1550)
  assert.equal(a.battlesCountered, 1)
})

test('conquerors: castle plan pulls in the chain, in order', () => {
  const plan = cq.buildOrder(d, [2])
  assert.deepEqual(plan.steps.map(s => s.building.name), ['Barracks I', 'Barracks II', 'Barracks III'])
  assert.deepEqual(plan.steps.map(s => s.auto), [true, true, false])
  assert.equal(plan.total, 1500)
  assert.deepEqual(plan.steps[2].linkedMissing.map(b => b.name), ['Market'])
  assert.deepEqual(cq.buildOrder(d, [2, 3]).steps.map(s => s.building.name), ['Market', 'Barracks I', 'Barracks II', 'Barracks III'])
})

test('conquerors: Forgemarks per item class', () => {
  assert.deepEqual(cq.currenciesFor(d, 'Bows').map(c => c.name), ['Forgemark', 'Greater Forgemark'])
  assert.deepEqual(cq.itemClassList(d), ['Bows', 'Helmets', 'Wands'])
})

test('conquerors: saved state is cleaned', () => {
  assert.deepEqual(cq.parseState(null), cq.emptyState())
  assert.deepEqual(cq.parseState('{bad'), cq.emptyState())
  const s = cq.parseState(JSON.stringify({ faction: 2, plan: [1, -1, 'x', 3], built: [0], commanders: { Althea: { beaten: '3', note: 'x'.repeat(500) } }, stash: { Forgemark: 4, Bad: -2, Nope: 'x' } }))
  assert.equal(s.faction, 2)
  assert.deepEqual(s.plan, [1, 3])
  assert.equal(s.commanders.Althea.beaten, 3)
  assert.equal(s.commanders.Althea.note.length, 300)
  assert.deepEqual(s.stash, { Forgemark: 4 })
})

test('conquerors: the bundled data file', () => {
  assert.ok(cq.isCqData(real), 'shape')
  assert.ok(!cq.isCqData({ v: 2 }))
  const byName = (n) => real.troops.find(t => t.name === n && t.veterancy === 'Regular')
  // read by hand from poe2db on 13 Dec 2026 (not scraped)
  for (const [n, power, life, damage] of [['Ezomyte Soldier', 4, 512, 26], ['Seraph of Blind Devotion', 40, 9000, 200], ['Chained Chimera', 31, 4912, 78], ['Jade Spearwoman', 15, 587, 80], ['Azak Spearfighter', 7, 611, 57]]) {
    const t = byName(n)
    assert.ok(t, n)
    assert.deepEqual([t.power, t.life, t.damage], [power, life, damage], n)
  }
  // gold as of patch 1.0.0c (data 1.0.0.5): half the 13 Dec figures (75, 200, 1550)
  assert.equal(byName('Ezomyte Soldier').bastionGold, 38)
  assert.equal(byName('Ezomyte Soldier').atlasGold, 100)
  assert.equal(byName('Chained Chimera').atlasGold, 775)
  assert.equal(real.buildings.find(b => b.name === 'Red Guard Barracks II').cost, 9600)
  assert.equal(real.buildings.find(b => b.name === 'Jade Carver').cost, 16600)
  assert.deepEqual(real.factions.filter(f => f.castle).map(f => f.name).sort(), ['Ezomyte', 'Karui', 'Maraketh'])
  assert.equal(real.commanders.length, 3)
  for (const b of real.battles) for (const e of b.enemies) assert.ok(real.troops[e.troop], `${b.name} enemy row`)
  for (const b of real.buildings) if (b.requires != null) assert.ok(real.buildings[b.requires], `${b.name} requirement`)
  assert.ok(cq.factionRows(real).length >= 3)
})

test('conquerors: builder helpers', () => {
  assert.equal(plain('[Forgemark|Greater Forgemark]'), 'Greater Forgemark')
  assert.equal(plain('Uses [ConquerorsBeast|Beast] magic\r\nok'), 'Uses Beast magic\nok')
  assert.throws(() => buildConquerors({ tables: {} }), /missing/)
})

test('conquerors: a troop that can\'t hurt an enemy ranks low instead of dropping out', () => {
  const dz = { ...d, troops: [...d.troops, T(8, 'Mute', { damage: 0 })] }
  const adv = cq.counterAdvice(dz, [3], [dz.troops[2], dz.troops[8]])
  assert.equal(adv.length, 2)
  assert.equal(adv.at(-1).troop.name, 'Mute')
  assert.ok(adv.at(-1).score < 0.05)
  // real data: Unholy Magic troops against an immune Royal Knight still show, at the bottom
  const knight = real.troops.find(t => t.name === 'Royal Knight')
  if (knight) {
    const cands = cq.distinctTroops(real)
    const res = cq.counterAdvice(real, [knight.i], cands)
    assert.equal(res.length, cands.filter(c => c.damage != null && c.life != null).length)
  }
})

test('conquerors: saved state ignores prototype keys', () => {
  const s = cq.parseState('{"commanders":{"__proto__":{"beaten":3},"Althea":{"beaten":2}},"stash":{"__proto__":5,"constructor":2,"Forgemark":4}}')
  assert.deepEqual(Object.keys(s.commanders), ['Althea'])
  assert.deepEqual(Object.keys(s.stash), ['Forgemark'])
  assert.equal(({}).beaten, undefined)
})

test('conquerors: a data file with missing numbers is refused', () => {
  assert.ok(cq.isCqData(real))
  const broken = { ...real, troops: real.troops.map((t, i) => i === 3 ? { ...t, power: undefined } : t) }
  assert.equal(cq.isCqData(broken), false)
  const noCost = { ...real, buildings: real.buildings.map((b, i) => i === 0 ? { ...b, cost: null } : b) }
  assert.equal(cq.isCqData(noCost), false)
})

test('conquerors: the builder stops when the schema moved a column it reads', async () => {
  const { checkColumns, COLUMNS } = await import('../tools/conquerors-build.mjs')
  const cols = (spec) => spec.split(' ').map(p => {
    const [key, code] = p.split(':')
    return { key, type: { s: 'string', f: 'foreignrow', r: 'row', i: 'i32', h: 'i16', b: 'bool' }[code[0]], array: code.endsWith('[]') }
  })
  const raw = { tables: Object.fromEntries(Object.entries(COLUMNS).map(([n, spec]) => [n, { columns: cols(spec), rows: [] }])) }
  checkColumns(raw)
  raw.tables.ConquerorsTroopTypes.columns = raw.tables.ConquerorsTroopTypes.columns.filter(c => c.key !== '_c8')
  assert.throws(() => checkColumns(raw), /ConquerorsTroopTypes\._c8 is gone/)
  raw.tables.ConquerorsUnitTypes.columns[0].type = 'string'
  assert.throws(() => checkColumns(raw), /ConquerorsUnitTypes\._c3 is string, expected i32/)
})

test('conquerors: daily refresh helpers', async () => {
  const r = await import('./.build/conquerors-refresh.mjs')
  assert.match(r.cqDataUrl('1.0.110'), /\/master\/renderer\/public\/data\/poe2\/conquerors\.json$/)
  assert.match(r.cqDataUrl('1.0.111-beta.2'), /\/dev\//)
  assert.ok(r.looksLikeCq(real))
  assert.equal(r.looksLikeCq({ ...real, patch: 'x' }), false)
  assert.equal(r.looksLikeCq({ ...real, troops: real.troops.slice(0, 3) }), false)
  assert.equal(r.looksLikeCq({ ...real, troops: [{ ...real.troops[0], power: '4' }, ...real.troops.slice(1)] }), false)
  assert.ok(r.keepRemote('1.0.0.3.3', '1.0.0.3.3'))
  assert.ok(r.keepRemote('1.0.1.0', '1.0.0.3.3'))
  assert.equal(r.keepRemote('1.0.0.3.2', '1.0.0.3.3'), false)
  assert.ok(r.keepRemote('1.0.0.3.2', undefined))
})

// Deathloom fork (17 Dec 2026): guide notes and the 1.0.0c stale-data notes
test('conquerors: guide notes are well formed', async () => {
  const g = await import('./.build/conquerors-guides.mjs')
  assert.ok(/^\d{4}-\d\d-\d\d$/.test(g.GUIDES_UPDATED))
  const ids = new Set()
  for (const s of g.GUIDES) {
    assert.ok(!ids.has(s.id), s.id)
    ids.add(s.id)
    assert.ok(s.title && s.points.length > 0, s.id)
    for (const p of s.points) {
      assert.ok(p.text.length > 20 && p.text.length < 400, `${s.id}: ${p.text}`)
      assert.ok(p.sure in g.SURE_LABEL, `${s.id}: ${p.sure}`)
      assert.ok(p.sources.length > 0 && p.sources.every(u => /^https:\/\/[^/]+\//.test(u)), `${s.id}: sources`)
      // two or more sources behind every "2+ sources" point
      if (p.sure === 'two') assert.ok(new Set(p.sources).size >= 2, `${s.id}: ${p.text}`)
      // poe2db is read by hand only and never cited as a guide here
      assert.ok(!p.sources.some(u => u.includes('poe2db')), `${s.id}: poe2db`)
    }
  }
  assert.equal(g.guideHost('https://www.aoeah.com/x'), 'aoeah.com')
})

test('conquerors: notes for game data older than patch 1.0.0c', () => {
  assert.ok(cq.patchCompare('1.0.0.3.3', cq.PATCH_C_DATA) < 0)
  assert.equal(cq.patchCompare('1.0.0.5', '1.0.0.5.0'), 0)
  assert.deepEqual(cq.staleNotes(real), [], 'bundled data is 1.0.0c or newer')
  const old = cq.staleNotes({ ...real, patch: '1.0.0.3.3' })
  assert.equal(old.length, 3)
  assert.ok(/half/.test(old[0]) && /Veteran/.test(old[1]) && /Sanguar/.test(old[2]))
  // newer data: nothing to say; an odd patch string: nothing either
  assert.deepEqual(cq.staleNotes({ ...real, patch: '1.0.0.5' }), [])
  assert.deepEqual(cq.staleNotes({ ...real, patch: 'x' }), [])
  // old data whose Veteran rows already differ: no Army Power note
  const fixed = { ...real, patch: '1.0.0.3.3', troops: real.troops.map(t => t.veterancy === 'Veteran' ? { ...t, power: t.power * 1.5 } : t) }
  assert.equal(cq.staleNotes(fixed).length, 2)
})
