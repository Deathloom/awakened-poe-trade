// Deathloom fork (backlog #20): respec cost text
import test from 'node:test'
import assert from 'node:assert/strict'
const r = await import('./.build/respec.mjs')

test('respecCost: PoE1 priced, unpriced; PoE2 gold', () => {
  assert.equal(r.respecCost({ game: 'poe1', refunds: 12, regretChaos: 1.5, divineChaos: 800 }).text, '12 Orbs of Regret ≈ 18c')
  assert.equal(r.respecCost({ game: 'poe1', refunds: 1, regretChaos: 0.8 }).text, '1 Orb of Regret ≈ 0.8c')
  assert.equal(r.respecCost({ game: 'poe1', refunds: 600, regretChaos: 2, divineChaos: 800 }).text, '600 Orbs of Regret ≈ 1.5 div')
  assert.equal(r.respecCost({ game: 'poe1', refunds: 5, regretChaos: null }).text, '5 Orbs of Regret')
  assert.equal(r.respecCost({ game: 'poe1', refunds: 0, regretChaos: 2 }).text, '0 Orbs of Regret')
  assert.equal(r.respecCost({ game: 'poe2', refunds: 7, regretChaos: 2 }).text, '7 refunds (gold)')
  assert.match(r.respecCost({ game: 'poe2', refunds: 1 }).title, /no Orb of Regret/)
})
