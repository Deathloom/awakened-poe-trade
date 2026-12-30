// Deathloom fork (30 Dec 2026, idea D7): open prefixes and suffixes on magic and rare items
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { openAffixes, openAffixText } = await import('./.build/open-affixes.mjs')

const p = { type: 'explicit', generation: 'prefix' }
const s = { type: 'explicit', generation: 'suffix' }

test('rare gear: 3 of each, crafted and fractured count, implicits do not', () => {
  const o = openAffixes({ rarity: 'Rare', category: 'Helmet', mods: [p, { type: 'fractured', generation: 'prefix' }, s, { type: 'crafted', generation: 'suffix' }, { type: 'implicit' }] })
  assert.deepEqual(o, { prefix: 1, suffix: 1, maxEach: 3 })
  assert.equal(openAffixText(o), '1 open prefix, 1 open suffix')
  assert.equal(openAffixText({ prefix: 2, suffix: 0, maxEach: 3 }), '2 open prefixes, 0 open suffixes')
  assert.equal(openAffixText({ prefix: 0, suffix: 0, maxEach: 3 }), 'No open prefix or suffix')
})

test('veiled mods take a slot (code review 30 Dec)', () => {
  assert.deepEqual(openAffixes({ rarity: 'Rare', category: 'Helmet', mods: [p, p, { type: 'veiled', generation: 'prefix' }, s] }), { prefix: 0, suffix: 2, maxEach: 3 })
})

test('PoE2 names, desecrated mods, jewels and magic items', () => {
  assert.deepEqual(openAffixes({ rarity: 'Rare', category: 'One Hand Mace', mods: [p, { type: 'desecrated', generation: 'suffix' }] }), { prefix: 2, suffix: 2, maxEach: 3 })
  assert.deepEqual(openAffixes({ rarity: 'Rare', category: 'Jewel', mods: [p, s, s] }), { prefix: 1, suffix: 0, maxEach: 2 })
  assert.deepEqual(openAffixes({ rarity: 'Magic', category: 'Ring', mods: [s] }), { prefix: 1, suffix: 0, maxEach: 1 })
})

test('nothing shown when it can not be known or can not be crafted', () => {
  assert.equal(openAffixes({ rarity: 'Rare', category: 'Helmet', mods: [p, { type: 'explicit' }] }), null)
  assert.equal(openAffixes({ rarity: 'Rare', category: 'Helmet', mods: [] }), null)
  assert.equal(openAffixes({ rarity: 'Rare', category: 'Helmet', isCorrupted: true, mods: [p] }), null)
  assert.equal(openAffixes({ rarity: 'Rare', category: 'Helmet', isMirrored: true, mods: [p] }), null)
  assert.equal(openAffixes({ rarity: 'Unique', category: 'Helmet', mods: [p] }), null)
  assert.equal(openAffixes({ rarity: 'Rare', category: 'Map', mods: [p] }), null)
  assert.equal(openAffixes({ rarity: 'Rare', category: 'Cluster Jewel', mods: [p] }), null)
})
