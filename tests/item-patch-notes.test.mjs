// Deathloom fork (30 Dec 2026, ideas C1–C3): patch notes on the price card
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { itemPatchNotes, POE2_101_JEWELLERY, POE2_101_VERISIUM } = await import('./.build/item-patch-notes.mjs')

test('PoE2 ring roll below the 1.0.1 range is flagged as an old roll', () => {
  const n = itemPatchNotes({ game: 'poe2', rarity: 'Rare', mods: [{ name: 'Searing', value: 9 }] })
  assert.equal(n.length, 1)
  assert.equal(n[0].tone, 'raise')
  assert.match(n[0].text, /12–14%/)
  assert.match(n[0].text, /Divine Orb/)
})

test('a value both ranges allow, or a mod not on the list, says nothing', () => {
  assert.deepEqual(itemPatchNotes({ game: 'poe2', mods: [{ name: 'Searing', value: 12 }] }), [])
  assert.deepEqual(itemPatchNotes({ game: 'poe2', mods: [{ name: 'Searing', value: 13 }] }), [])
  assert.deepEqual(itemPatchNotes({ game: 'poe2', mods: [{ name: 'Hale', value: 9 }] }), [])
  assert.deepEqual(itemPatchNotes({ game: 'poe2', mods: [{ value: 9 }] }), [])
})

test('amulet spell damage tiers too', () => {
  const n = itemPatchNotes({ game: 'poe2', mods: [{ name: "Incanter's", value: 40 }] })
  assert.match(n[0].text, /42–48%/)
})

test('Verisium uniques and Prospero\'s Coin get their note; PoE1 gets none', () => {
  assert.equal(POE2_101_VERISIUM.length, 8)
  assert.match(itemPatchNotes({ game: 'poe2', rarity: 'Unique', uniqueName: 'Redbeak' })[0].text, /Verisium/)
  assert.equal(itemPatchNotes({ game: 'poe2', rarity: 'Unique', uniqueName: "Prospero's Coin" })[0].tone, 'info')
  assert.deepEqual(itemPatchNotes({ game: 'poe1', rarity: 'Unique', uniqueName: 'Redbeak', mods: [{ name: 'Searing', value: 9 }] }), [])
})

test('every table row has the old range below or touching the new one', () => {
  for (const [name, [oMin, oMax, nMin, nMax]] of Object.entries(POE2_101_JEWELLERY)) {
    assert.ok(oMin < nMin && oMax <= nMax && nMin <= nMax, name)
  }
})
