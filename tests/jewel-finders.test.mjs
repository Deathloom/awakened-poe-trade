// Deathloom fork (W12): Megalomaniac / Watcher's Eye / Forbidden pair finders.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const jf = await import('./.build/jewel-finders.mjs')
const DATA = JSON.parse(readFileSync(new URL('../renderer/src/web/pob/jewel-finders-data.json', import.meta.url), 'utf8'))

test('jewel finders: data covers cluster notables and every PoE1 class', () => {
  assert.ok(Object.keys(DATA.cluster).length > 250)
  assert.deepEqual(Object.keys(DATA.forbidden).sort(), ['Duelist', 'Marauder', 'Ranger', 'Scion', 'Shadow', 'Templar', 'Witch'])
  assert.ok(DATA.forbidden.Ranger.Warden.length > 3, 'PoB id Raider is shown as Warden')
})

test('jewel finders: build tags from gems and stats', () => {
  const t = jf.buildTags({ mainGems: ['Righteous Fire', 'Burning Damage Support'], gems: ['Righteous Fire', 'Purity of Fire', 'Raise Zombie'], stats: { Life: 6000, EnergyShield: 100 } })
  assert.ok(t.main.has('Fire') && t.main.has('Damage over Time'))
  assert.ok(t.all.has('Life') && !t.all.has('Energy Shield'))
  assert.ok(t.all.has('Minion') && !t.main.has('Minion'), 'a zombie on the side is not a minion build')
  const m = jf.buildTags({ mainGems: ['Summon Skeletons'], gems: [], stats: { MinionTotalDPS: 1e6, TotalDPS: 10, EnergyShield: 9000, Life: 1000 } })
  assert.ok(m.main.has('Minion') && m.all.has('Energy Shield'))
})

test('jewel finders: Megalomaniac ranking favours the main skill and skips minion lines for self builds', () => {
  const tags = jf.buildTags({ mainGems: ['Fireball', 'Spell Echo Support'], gems: [], stats: { Life: 5000 } })
  const pool = {
    Fiery: ['20% increased Fire Damage', '10% increased Cast Speed for Spells'],
    Frosty: ['20% increased Cold Damage'],
    Pets: ['Minions deal 20% increased Fire Damage'],
    Tough: ['8% increased maximum Life']
  }
  const r = jf.rankNotables(pool, tags)
  assert.equal(r[0].name, 'Fiery')
  assert.ok(!r.some(x => x.name === 'Frosty' || x.name === 'Pets'))
  assert.ok(r.some(x => x.name === 'Tough'))
  // real data: a fire spell build gets fire notables
  const real = jf.rankNotables(DATA.cluster, tags, 10)
  assert.ok(real.length === 10 && real.every(n => n.score > 0))
  assert.ok(real.slice(0, 5).some(n => n.tags.includes('Fire')))
})

test('jewel finders: Watcher\'s Eye mods per build aura', () => {
  assert.deepEqual(jf.buildAuras(['Hatred', 'Vaal Grace', 'Cyclone', 'Purity of Fire']), ['Grace', 'Hatred', 'Purity of Fire'])
  const stats = [
    { ref: '#% increased Cold Damage while affected by Hatred', id: 'explicit.a' },
    { ref: '#% chance to Evade while affected by Grace', id: 'explicit.b' },
    { ref: '#% increased Fire Damage while affected by Purity of Fire', id: 'explicit.c' },
    { ref: '#% of Damage taken while affected by Purity of Elements', id: 'explicit.d' },
    { ref: '#% increased Damage while affected by a Herald', id: 'explicit.e' },
    { ref: '#% increased Cold Damage while affected by Hatred', id: 'explicit.a' }
  ]
  const m = jf.watcherMods(stats, ['Hatred', 'Purity of Fire'])
  assert.deepEqual([...m.keys()], ['Hatred', 'Purity of Fire'])
  assert.equal(m.get('Hatred').length, 1)
  assert.equal(m.get('Purity of Fire')[0].id, 'explicit.c')
  assert.equal(jf.auraOfMod('#% of Damage taken while affected by Purity of Elements'), 'Purity of Elements')
})

test('jewel finders: Forbidden choices, own ascendancy first, taken ones left out', () => {
  const g = jf.forbiddenChoices(DATA.forbidden, 'Duelist', 'Slayer', (n) => n === DATA.forbidden.Duelist.Slayer[0])
  assert.equal(g[0].ascendancy, 'Slayer')
  assert.ok(g[0].own)
  assert.ok(!g[0].notables.includes(DATA.forbidden.Duelist.Slayer[0]))
  assert.equal(g.length, 3)
  assert.equal(jf.forbiddenChoices(DATA.forbidden, undefined, 'Warden')[0].ascendancy, 'Warden')
  assert.deepEqual(jf.forbiddenChoices(DATA.forbidden, undefined, undefined), [])
  assert.match(jf.forbiddenRef('X', 'Flame'), /on Forbidden Flesh$/)
})

test('jewel finders: trade queries', () => {
  assert.deepEqual(jf.splitTradeId('explicit.stat_1|38999'), { id: 'explicit.stat_1', option: 38999 })
  assert.deepEqual(jf.splitTradeId('explicit.stat_1'), { id: 'explicit.stat_1' })
  const all = jf.uniqueQuery('Megalomaniac', 'Medium Cluster Jewel', [{ id: 'a' }, { id: 'b', option: 5 }])
  assert.equal(all.query.stats[0].type, 'and')
  assert.deepEqual(all.query.stats[0].filters[1].value, { option: 5 })
  assert.equal(all.query.name, 'Megalomaniac')
  const any = jf.uniqueQuery('Watcher\'s Eye', 'Prismatic Jewel', [{ id: 'a' }, { id: 'b' }, { id: 'c' }], 2)
  assert.deepEqual(any.query.stats[0], { type: 'count', value: { min: 2 }, filters: [{ id: 'a', disabled: false }, { id: 'b', disabled: false }, { id: 'c', disabled: false }] })
})
