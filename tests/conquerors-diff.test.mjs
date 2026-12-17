import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diffConquerors, changesMarkdown, changeLine } from '../tools/conquerors-diff.mjs'

const troop = (id, name, extra = {}) => ({ id, name, veterancy: 'Regular', power: 10, life: 100, damage: 10, atlasGold: 200, bastionGold: null, ...extra })

test('conquerors diff: folds a shared change and keeps the odd ones', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  const oldD = { patch: '1.0.0.3', troops: ids.map(i => troop(i, i.toUpperCase())), buildings: [{ id: 'B1', name: 'Barracks I', cost: 100 }, { id: 'B2', name: 'Old Hall', cost: 5 }] }
  const newD = {
    patch: '1.0.0.5',
    troops: [...ids.map(i => troop(i, i.toUpperCase(), { atlasGold: i === 'f' ? 150 : 101 })), troop('a', 'A', { veterancy: 'Veteran', atlasGold: null }), troop('g', 'G')],
    buildings: [{ id: 'B1', name: 'Barracks I', cost: 120 }]
  }
  const oldWithVet = { ...oldD, troops: [...oldD.troops, troop('a', 'A', { veterancy: 'Veteran' })] }
  const d = diffConquerors(oldWithVet, newD)
  assert.deepEqual(d.list.map(changeLine), [
    'Atlas gold: halved for 5 troops',
    'F: Atlas gold 200 → 150',
    'G: new troop',
    'Barracks I: cost 100 → 120',
    'Old Hall: removed'
  ])
  assert.equal(d.total, 5)
  assert.match(changesMarkdown(d), /^What changed from patch 1\.0\.0\.3 to 1\.0\.0\.5 \(5\):\n- Atlas gold: halved/)
})

test('conquerors diff: nothing changed', () => {
  const d = { patch: '1', troops: [troop('a', 'A')], buildings: [] }
  assert.equal(changesMarkdown(diffConquerors(d, { ...d, patch: '2' })), 'No troop or building numbers changed between patch 1 and 2.')
})
