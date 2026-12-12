// Deathloom fork (W7): map / waystone value numbers and farming goal verdict.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/map-value.mjs')

const POE1 = `Item Class: Maps
Rarity: Rare
Grim Dwelling
Cemetery Map
--------
Map Tier: 16
Item Quantity: +92% (augmented)
Item Rarity: +48% (augmented)
Monster Pack Size: +30% (augmented)
More Currency: +40% (augmented)
More Maps: +55% (augmented)
Quality: +20% (augmented)
--------
Item Level: 83
--------
Monsters reflect 18% of Elemental Damage
--------
Reward: Foil Unique Kaom's Heart
`

const POE2 = `Item Class: Waystones
Rarity: Rare
Gloom Path
Waystone (Tier 15)
--------
Waystone Tier: 15
Revives Available: 0
Pack Size: +25% (augmented)
Magic Monsters: +35% (augmented)
Rare Monsters: +40% (augmented)
Item Rarity: +70% (augmented)
Waystone Drop Chance: +180% (augmented)
`

test('map value: PoE1 numbers read from the map text', () => {
  const n = m.mapNumbers(POE1)
  assert.deepEqual(n.map(x => [x.key, x.value]), [['quantity', 92], ['rarity', 48], ['pack', 30], ['currency', 40], ['maps', 55]])
  assert.equal(m.mapTier(POE1), 16)
})

test('map value: PoE2 waystone numbers', () => {
  const n = m.mapNumbers(POE2)
  assert.deepEqual(n.map(x => [x.key, x.value]), [['rarity', 70], ['pack', 25], ['waystones', 180], ['magic', 35], ['rare', 40], ['revives', 0]])
  assert.equal(m.mapTier(POE2), 15)
})

const POE1_330 = `Item Class: Maps
Rarity: Rare
Grim Dwelling
Cemetery Map
--------
Map Tier: 16
Atlas Drops: +78% (augmented)
Item Rarity: +40% (augmented)
Monster Pack Size: +30% (augmented)
More Threads: +35% (augmented)
--------
78% increased Atlas Drops in this Area
`

test('map value: 3.30 Atlas Drops counts for every PoE1 goal', () => {
  const n = m.mapNumbers(POE1_330)
  assert.deepEqual(n.map(x => [x.key, x.value]), [['atlas', 78], ['rarity', 40], ['pack', 30], ['scarabs', 35]])
  for (const goal of m.FARM_GOALS.poe1) {
    const t = m.goalTiles(n, goal).find(t => t.key === 'atlas')
    assert.equal(t.wanted, true)
    assert.equal(t.missing, false)
    assert.equal(t.value, 78)
  }
  const maps = m.FARM_GOALS.poe1.find(g => g.id === 'maps')
  assert.equal(m.goalScore(n, maps).score, 78 + 30 + 35)
})

test('map value: goal tiles show missing numbers as +0 and flag them', () => {
  const goal = m.FARM_GOALS.poe1.find(g => g.id === 'maps')
  const tiles = m.goalTiles(m.mapNumbers(POE1), goal)
  const scarabs = tiles.find(t => t.key === 'scarabs')
  assert.equal(scarabs.missing, true)
  assert.equal(scarabs.value, 0)
  assert.equal(tiles.find(t => t.key === 'maps').wanted, true)
  // numbers outside the goal still shown, after the goal's
  assert.equal(tiles.find(t => t.key === 'currency').wanted, false)
})

test('map value: verdict per goal', () => {
  const cur = m.FARM_GOALS.poe1.find(g => g.id === 'currency')
  const r = m.goalScore(m.mapNumbers(POE1), cur)
  assert.equal(r.score, 92 + 24 + 30 + 40) // old map: quantity counts as atlas drops
  assert.equal(r.verdict, 'good')
  assert.equal(m.goalScore([], cur).verdict, 'low')
  const way = m.FARM_GOALS.poe2.find(g => g.id === 'waystones')
  assert.equal(m.goalScore(m.mapNumbers(POE2), way).verdict, 'good')
})

test('map value: reward lines', () => {
  assert.deepEqual(m.rewardLines(POE1), ["Reward: Foil Unique Kaom's Heart"])
  assert.deepEqual(m.rewardLines(POE2), [])
})

// Deathloom fork: worth-running score (reward vs danger for the build)
test('worth running: great reward, nothing risky = Run it', () => {
  const goal = m.FARM_GOALS.poe1[0]
  const w = m.worthRunning(m.mapNumbers(POE1), goal, { checked: true, cantRun: [], risky: [] }, m.rewardLines(POE1))
  assert.equal(w.verdict, 'run')
  assert.equal(w.score, 70) // 186 of 250 → 60, +10 reward line
  assert.ok(w.reasons.some(r => r.includes('reward line')))
})

test('worth running: risky mods cost points and change the verdict', () => {
  const goal = m.FARM_GOALS.poe1[0]
  const clean = m.worthRunning(m.mapNumbers(POE1), goal, { checked: true, cantRun: [], risky: [] })
  const risky = m.worthRunning(m.mapNumbers(POE1), goal, { checked: true, cantRun: [], risky: [{ mod: 'Monsters reflect 18% of Elemental Damage', reason: 'elemental hits' }] })
  assert.equal(risky.score, clean.score - m.RISKY_PENALTY)
  assert.equal(risky.verdict, 'care')
  assert.ok(risky.reasons.some(r => r.includes('reflect')))
})

test('worth running: a can\'t-run mod means Skip at 0', () => {
  const w = m.worthRunning(m.mapNumbers(POE1), m.FARM_GOALS.poe1[0], { checked: true, cantRun: ['Monsters reflect 18% of Elemental Damage'], risky: [] })
  assert.equal(w.verdict, 'skip')
  assert.equal(w.score, 0)
})

test('worth running: PoE2 waystone, no build and empty maps', () => {
  const w = m.worthRunning(m.mapNumbers(POE2), m.FARM_GOALS.poe2[0], { checked: false, cantRun: [], risky: [] })
  assert.ok(w.score > 0)
  assert.ok(w.reasons.some(r => r.includes('No build loaded')))
  const empty = m.worthRunning([], m.FARM_GOALS.poe2[0], null)
  assert.equal(empty.verdict, 'low')
  assert.equal(empty.score, 0)
  assert.ok(empty.reasons.some(r => r.includes('not checked here')))
})
