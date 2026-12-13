// UI review 13 Dec 2026: the hotkey warning names the key's use in the game being played
import test from 'node:test'
import assert from 'node:assert/strict'

const k = await import('./.build/game-key-use.mjs')

test('PoE2 keys: dodge roll and weapon swap are taken, free keys are free', () => {
  assert.equal(k.gameKeyUse('poe2', 'Space'), 'dodge roll')
  assert.equal(k.gameKeyUse('poe2', 'X'), 'weapon set swap')
  assert.equal(k.gameKeyUse('poe2', 'Ctrl + Shift + F12'), undefined)
  assert.equal(k.gameKeyUse('poe2', null), undefined)
})

test('PoE1 keys come from the PoE1 list', () => {
  assert.equal(k.gameKeyUse('poe1', 'Space'), k.gameKeyUse(undefined, 'Space'))
  assert.equal(k.gameKeyUse('poe1', ''), undefined)
})
