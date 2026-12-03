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
