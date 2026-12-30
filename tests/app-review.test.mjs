// Deathloom fork (app review wave R, 1 Dec 2026): where things live, per game
import test from 'node:test'
import assert from 'node:assert/strict'

const profit = await import('./.build/profit-tabs.mjs')
const game = await import('./.build/game.mjs')

const ids = (g, where) => profit.profitTabsFor(g, where).map(t => t.id)

test('Profit shows in PoE2 (R1)', () => {
  assert.equal(game.POE1_ONLY_VIEWS.has('profit'), false)
  assert.equal(game.POE1_ONLY_PANELS.has('money'), false)
  // layout review 22 Dec 2026: Content value is League → Rewards in the window; the panel keeps it
  assert.deepEqual(ids('poe2', 'tab'), ['advisor', 'counter'])
  assert.deepEqual(ids('poe2', 'panel'), ['advisor', 'content', 'counter', 'farm'])
})

test('Profit tab: currency tools only; panel keeps Farming (R2; Loot split went 22 Dec)', () => {
  assert.deepEqual(ids('poe1', 'tab'), ['advisor', 'gems', 'counter', 'cards', 'dust'])
  assert.deepEqual(ids('poe1', 'panel'), ['advisor', 'content', 'gems', 'counter', 'cards', 'dust', 'farm'])
  for (const gone of ['craft', 'viscera', 'temple', 'wombgifts', 'split']) {
    assert.ok(!profit.PROFIT_TABS.some(t => t.id === gone), `${gone} moved out of Profit`)
  }
})

test('Get a build: one site list per game (R4)', async () => {
  const sites = await import('./.build/build-sites.mjs')
  const poe1 = sites.buildSitesFor('poe1')
  const poe2 = sites.buildSitesFor('poe2')
  assert.equal(sites.buildSitesFor(undefined), poe1)
  for (const list of [poe1, poe2]) {
    assert.ok(list.length >= 3)
    for (const s of list) {
      assert.match(s.url, /^https:\/\//)
      assert.ok(s.name && s.what)
    }
    assert.equal(new Set(list.map(s => s.url)).size, list.length, 'no duplicate links')
  }
  // the PoE2 list points at PoE2 pages (pobb.in serves both games)
  for (const s of poe2) assert.ok(/poe2|poe-2|pobb\.in/.test(s.url), s.url)
  for (const s of poe1) assert.ok(!/poe2|poe-2/.test(s.url), s.url)
})

test('tray quick actions (H4): only the two switch targets pick a game', () => {
  assert.equal(game.trayGameSwitch('switch-game-poe1'), 'poe1')
  assert.equal(game.trayGameSwitch('switch-game-poe2'), 'poe2')
  assert.equal(game.trayGameSwitch('hide-cards'), null)
  assert.equal(game.trayGameSwitch('switch-game-poe3'), null)
})
