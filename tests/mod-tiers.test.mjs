// Deathloom fork (W3): the tier list shown when hovering a mod in the price check.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { tierLadder } = await import('./.build/mod-tiers.mjs')

const data = {
  v: 1,
  source: 'test',
  types: ['IncreasedLife', 'Other'],
  mods: [
    ['Hale', 0, 0, 1, '+(10-19) to maximum Life'],
    ['Healthy', 0, 0, 6, '+(20-29) to maximum Life'],
    ['Sanguine', 0, 0, 16, '+(30-39) to maximum Life'],
    ['Prime', 0, 0, 80, '+(200-214) to maximum Life'],
    ['of Hale', 1, 1, 1, 'something']
  ],
  classes: [[0, 1, 2, 4], [0, 1, 2, 3, 4]],
  bases: { Gloves: 0, Robe: 1 }
}

test('mod tiers: PoE1 numbering (T1 = best), own tier marked', () => {
  const rows = tierLadder(data, 'Gloves', { name: 'Healthy', generation: 'prefix', tier: 2 }, 10)
  assert.deepEqual(rows.map(r => [r.tier, r.name, r.current, r.tooHigh]), [
    [1, 'Sanguine', false, true],
    [2, 'Healthy', true, false],
    [3, 'Hale', false, false]
  ])
})

test('mod tiers: PoE2 numbering (T1 = lowest) is detected from the item', () => {
  const rows = tierLadder(data, 'Robe', { name: 'Healthy', generation: 'prefix', tier: 2 })
  assert.deepEqual(rows.map(r => [r.tier, r.name, r.current]), [
    [4, 'Prime', false], [3, 'Sanguine', false], [2, 'Healthy', true], [1, 'Hale', false]
  ])
})

test('mod tiers: nothing for unknown base, no name, wrong generation, single tier', () => {
  assert.equal(tierLadder(data, 'Nope', { name: 'Hale', generation: 'prefix', tier: 1 }), null)
  assert.equal(tierLadder(data, 'Gloves', { generation: 'prefix', tier: 1 }), null)
  assert.equal(tierLadder(data, 'Gloves', { name: 'Hale', generation: 'suffix', tier: 1 }), null)
  assert.equal(tierLadder(data, 'Gloves', { name: 'of Hale', generation: 'suffix', tier: 1 }), null)
})

for (const [game, file, base, name] of [
  ['PoE1', 'renderer/public/data/mod-tiers.json', 'Vaal Regalia', 'Prime'],
  ['PoE2', 'renderer/public/data/poe2/mod-tiers.json', 'Vile Robe', 'Hale']
]) {
  test(`mod tiers: shipped ${game} data has a life ladder for ${base}`, () => {
    const shipped = JSON.parse(readFileSync(join(root, file), 'utf8'))
    const rows = tierLadder(shipped, base, { name, generation: 'prefix' })
    assert.ok(rows && rows.length >= 8, `${rows?.length}`)
    assert.ok(rows.every(r => /maximum Life/.test(r.text)))
  })
}

// Spawn weights (PoE1): first tag of the base decides; "1 in N" over the
// prefixes (or suffixes) the base can roll at the item's level.
const { buildModTiers, spawnWeight, compareVersions, looksComplete } = await import('./.build/mod-tiers-build.mjs')

test('mod tiers: spawn weight uses the first spawn tag the base has', () => {
  const mod = { spawn_weights: [{ tag: 'gloves', weight: 0 }, { tag: 'armour', weight: 500 }, { tag: 'default', weight: 1000 }] }
  assert.equal(spawnWeight(mod, new Set(['armour', 'gloves', 'default'])), 0)
  assert.equal(spawnWeight(mod, new Set(['armour', 'default'])), 500)
  assert.equal(spawnWeight(mod, new Set(['default'])), 1000)
  assert.equal(spawnWeight(mod, new Set(['ring'])), 0)
})

test('mod tiers: builder keeps weights per base class, drops 0/1-only exports', () => {
  const mods = {
    LifeA: { name: 'Hale', text: '+1 life', type: 'Life', domain: 'item', generation_type: 'prefix', required_level: 1, spawn_weights: [{ tag: 'gloves', weight: 1000 }, { tag: 'armour', weight: 500 }] },
    LifeB: { name: 'Healthy', text: '+2 life', type: 'Life', domain: 'item', generation_type: 'prefix', required_level: 10, spawn_weights: [{ tag: 'armour', weight: 250 }] },
    Ess: { name: 'Ess', text: 'x', type: 'Life', domain: 'item', generation_type: 'prefix', is_essence_only: true, spawn_weights: [{ tag: 'armour', weight: 1 }] }
  }
  const bases = {
    a: { name: 'Gloves', domain: 'item', tags: ['gloves', 'armour'] },
    b: { name: 'Robe', domain: 'item', tags: ['body_armour', 'armour'] },
    c: { name: 'Unreleased', domain: 'item', tags: ['armour'], release_state: 'unreleased' }
  }
  const out = buildModTiers(mods, bases, 'RePoE 1.2')
  assert.equal(out.v, 2)
  assert.deepEqual(Object.keys(out.bases), ['Gloves', 'Robe'])
  const g = out.bases.Gloves; const r = out.bases.Robe
  assert.notEqual(g, r)
  assert.deepEqual(out.weights[g], [1000, 250])
  assert.deepEqual(out.weights[r], [500, 250])

  for (const m of Object.values(mods)) m.spawn_weights = m.spawn_weights.map(w => ({ ...w, weight: 1 }))
  const poe2 = buildModTiers(mods, bases, 'RePoE 0.5')
  assert.equal(poe2.weights, undefined)
  assert.equal(looksComplete(poe2), false)
})

test('mod tiers: rarity column (1 in N) from weights, none above item level', () => {
  const w = { ...data, weights: [[1000, 500, 250, 999], [1000, 500, 250, 50, 999]] }
  const rows = tierLadder(w, 'Gloves', { name: 'Healthy', generation: 'prefix', tier: 2 }, 10)
  // pool at ilvl 10 = Hale 1000 + Healthy 500 (suffix and Sanguine excluded)
  assert.deepEqual(rows.map(r => [r.name, r.weight, r.oneIn]), [
    ['Sanguine', 250, undefined], ['Healthy', 500, 3], ['Hale', 1000, 2]
  ])
  assert.ok(tierLadder(data, 'Gloves', { name: 'Healthy', generation: 'prefix', tier: 2 }, 10).every(r => r.weight == null))
})

test('mod tiers: RePoE version compare', () => {
  assert.ok(compareVersions('3.30.0.6', '3.30.0.4.3') > 0)
  assert.ok(compareVersions('0.5.5.10', '0.5.5.9') > 0)
  assert.equal(compareVersions('1.2', '1.2.0'), 0)
})

test('mod tiers: shipped PoE1 data has weights, PoE2 has none', () => {
  const p1 = JSON.parse(readFileSync(join(root, 'renderer/public/data/mod-tiers.json'), 'utf8'))
  const p2 = JSON.parse(readFileSync(join(root, 'renderer/public/data/poe2/mod-tiers.json'), 'utf8'))
  assert.equal(p1.weights.length, p1.classes.length)
  assert.ok(p1.weights.every((wl, i) => wl.length === p1.classes[i].length))
  assert.equal(p2.weights, undefined)
  const rows = tierLadder(p1, 'Vaal Regalia', { name: 'Prime', generation: 'prefix' }, 86)
  assert.ok(rows.some(r => r.oneIn > 1))
})

test('tier data age note (D2): amber when the data is older than the game patch', async () => {
  const { tierSourceNote, GAME_PATCH } = await import('./.build/mod-tiers.mjs')
  assert.equal(GAME_PATCH.poe1, '3.30')
  assert.deepEqual(tierSourceNote('poe1', 'RePoE 3.30.0.6'), { text: 'Tiers from game data 3.30.0.6', stale: false })
  assert.equal(tierSourceNote('poe1', 'RePoE 3.29.1.2').stale, true)
  const n = tierSourceNote('poe2', 'RePoE 0.5.5.10')
  assert.equal(n.stale, true)
  assert.match(n.text, /older than patch 1\.0/)
  assert.equal(tierSourceNote('poe2', ''), null)
})
