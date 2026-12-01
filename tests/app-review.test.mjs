// Deathloom fork (app review wave R, 1 Dec 2026): where things live, per game
import test from 'node:test'
import assert from 'node:assert/strict'

const profit = await import('./.build/profit-tabs.mjs')
const game = await import('./.build/game.mjs')

const ids = (g, where) => profit.profitTabsFor(g, where).map(t => t.id)

test('Profit shows in PoE2 (R1)', () => {
  assert.equal(game.POE1_ONLY_VIEWS.has('profit'), false)
  assert.equal(game.POE1_ONLY_PANELS.has('money'), false)
  assert.deepEqual(ids('poe2', 'tab'), ['counter'])
  assert.deepEqual(ids('poe2', 'panel'), ['counter', 'split', 'farm'])
})

test('Profit tab: currency tools only; panel keeps Loot split and Farming (R2)', () => {
  assert.deepEqual(ids('poe1', 'tab'), ['gems', 'counter', 'cards', 'dust'])
  assert.deepEqual(ids('poe1', 'panel'), ['gems', 'counter', 'cards', 'dust', 'split', 'farm'])
  for (const gone of ['craft', 'viscera', 'temple', 'wombgifts']) {
    assert.ok(!profit.PROFIT_TABS.some(t => t.id === gone), `${gone} moved out of Profit`)
  }
})
