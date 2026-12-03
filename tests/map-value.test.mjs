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
Monster Pack Size: +25% (augmented)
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
  assert.equal(r.score, 92 + 24 + 30 + 40)
  assert.equal(r.verdict, 'good')
  assert.equal(m.goalScore([], cur).verdict, 'low')
  const way = m.FARM_GOALS.poe2.find(g => g.id === 'waystones')
  assert.equal(m.goalScore(m.mapNumbers(POE2), way).verdict, 'good')
})

test('map value: reward lines', () => {
  assert.deepEqual(m.rewardLines(POE1), ["Reward: Foil Unique Kaom's Heart"])
  assert.deepEqual(m.rewardLines(POE2), [])
})
