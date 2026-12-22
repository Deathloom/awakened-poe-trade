// Deathloom fork (Strategy advisor, 3 Dec 2026): ranking, labels, own runs.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/strategy-advisor.mjs')
const t = await import('./.build/strategy-table.mjs')

const def = (over) => ({
  id: 'x', name: 'X', mechanic: 'M', effort: 3, build: 'mid', mapsPerHour: 10,
  perMap: [], startup: [], drops: [], loot: '', atlas: '', prep: [], sources: [], basis: 'source', ...over
})
const PRICES = { 'Orb of Alchemy': 1, 'Stacked Deck': 5, Thread: 10, Cheap: 2 }
const price = (n) => PRICES[n] ?? null

test('advisor: estimate = (drops + divines − setup) × maps per hour', () => {
  const rows = m.adviseStrategies({
    strategies: [
      def({ id: 'a', name: 'A', perMap: [{ name: 'Thread', qty: 2 }], drops: [{ name: 'Stacked Deck', qty: 10 }] }),
      def({ id: 'b', name: 'B', perMap: [{ name: 'Orb of Alchemy', qty: 1 }], divPerMap: 0.5, mapsPerHour: 12 })
    ],
    price, divine: 100, own: []
  })
  const a = rows.find(r => r.id === 'a')
  assert.equal(a.cost, 20)
  assert.equal(a.perMap, 30)
  assert.equal(a.perHour, 300)
  const b = rows.find(r => r.id === 'b')
  assert.equal(b.perMap, 49)
  assert.equal(b.perHour, 588)
  assert.deepEqual(rows.map(r => r.id), ['b', 'a'])
})

test('advisor: unpriced rows are skipped, missing items listed', () => {
  const rows = m.adviseStrategies({
    strategies: [
      def({ id: 'none', drops: [{ name: 'Nope', qty: 1 }] }),
      def({ id: 'lump', divPerMap: 1 }),
      def({ id: 'part', perMap: [{ name: 'Gone', qty: 1 }], drops: [{ name: 'Cheap', qty: 3 }] })
    ],
    price, divine: null, own: []
  })
  assert.deepEqual(rows.map(r => r.id), ['part'])
  assert.deepEqual(rows[0].missing, ['Gone'])
})

test('advisor: three labels', () => {
  const rows = m.adviseStrategies({
    strategies: [
      def({ id: 'best', effort: 4, drops: [{ name: 'Stacked Deck', qty: 10 }], startup: [{ name: 'Thread', qty: 100 }] }),
      def({ id: 'easy', effort: 1, drops: [{ name: 'Stacked Deck', qty: 8 }], startup: [{ name: 'Thread', qty: 50 }] }),
      def({ id: 'cheap', effort: 2, drops: [{ name: 'Cheap', qty: 3 }] }),
      def({ id: 'loss', effort: 1, perMap: [{ name: 'Thread', qty: 9 }], drops: [{ name: 'Cheap', qty: 1 }] })
    ],
    price, divine: 100, own: []
  })
  const by = Object.fromEntries(rows.map(r => [r.id, r.labels]))
  assert.deepEqual(by.best, ['best'])
  assert.deepEqual(by.easy, ['easy'])
  assert.deepEqual(by.cheap, ['cheap'])
  assert.deepEqual(by.loss, [])
  assert.deepEqual(m.topThree(rows).map(r => r.id), ['best', 'easy', 'cheap'])
})

test('advisor: budget picks the cheapest affordable; build filter', () => {
  const strategies = [
    def({ id: 'big', build: 'strong', drops: [{ name: 'Stacked Deck', qty: 10 }], startup: [{ name: 'Thread', qty: 100 }] }),
    def({ id: 'small', build: 'any', drops: [{ name: 'Cheap', qty: 3 }] })
  ]
  let rows = m.adviseStrategies({ strategies, price, divine: 100, own: [], budget: 50 })
  assert.equal(rows.find(r => r.id === 'big').affordable, false)
  assert.equal(rows.find(r => r.id === 'small').affordable, true)
  rows = m.adviseStrategies({ strategies, price, divine: 100, own: [], build: 'mid' })
  assert.deepEqual(rows.map(r => r.id), ['small'])
  assert.equal(rows[0].affordable, null)
})

test('advisor: own runs replace the estimate after 10 maps; own-only strategies listed', () => {
  const strategies = [def({ id: 'a', name: 'Essence alch-and-go', drops: [{ name: 'Cheap', qty: 3 }] })]
  const own = (maps) => [
    { name: 'essence ALCH-and-go', maps, perHour: 900, perMap: 40, costPerMap: 5, minutesPerMap: 4 },
    { name: 'My Breach', maps: 12, perHour: 400, perMap: 30, costPerMap: 2, minutesPerMap: 5 },
    { name: 'No strategy set', maps: 50, perHour: 9999, perMap: 1, costPerMap: 0, minutesPerMap: 1 }
  ]
  let rows = m.adviseStrategies({ strategies, price, divine: 100, own: own(9) })
  let a = rows.find(r => r.id === 'a')
  assert.equal(a.basis, 'source')
  assert.equal(a.maps, 9)
  assert.equal(a.perHour, 60)
  rows = m.adviseStrategies({ strategies, price, divine: 100, own: own(10) })
  a = rows.find(r => r.id === 'a')
  assert.equal(a.basis, 'yours')
  assert.equal(a.perHour, 900)
  assert.equal(a.mapsPerHour, 15)
  assert.deepEqual(rows.map(r => r.name), ['Essence alch-and-go', 'My Breach'])
  assert.equal(rows[1].effort, null)
})

test('strategy table: PoE1 and PoE2 rows are well formed', () => {
  for (const game of ['poe1', 'poe2']) {
    const tab = t.strategyTable(game)
    assert.ok(tab.strategies.length >= (game === 'poe1' ? 6 : 4), game)
    const ids = new Set()
    for (const s of tab.strategies) {
      assert.ok(!ids.has(s.id), s.id)
      ids.add(s.id)
      assert.ok(s.effort >= 1 && s.effort <= 5)
      assert.ok(s.mapsPerHour > 0)
      // a row with no figure for this game version carries no old numbers (20 Dec 2026)
      if (s.noFigure) assert.ok(!s.drops.length && !s.divPerMap, `${s.id}: no figure means no carried numbers`)
      else assert.ok(s.drops.length > 0 || s.divPerMap > 0, `${s.id} has loot`)
      assert.ok(s.sources.length > 0 && s.sources.every(u => u.startsWith('https://')), `${s.id} sources`)
      assert.ok(!s.costDivPerMap || s.costNote, `${s.id}: tablet cost says what it is`)
      if (game === 'poe1') assert.ok(/Scarab/.test(JSON.stringify(s)) === false, `${s.id}: 3.30 has no Scarabs`)
      // PoE2 has no Threads or Scarabs
      else assert.ok(!/Thread|Scarab/.test(JSON.stringify([s.perMap, s.drops, s.startup])), `${s.id}: PoE1 item in PoE2`)
    }
  }
  // PoE2 rows are for 1.0 and say plainly that the figures are estimates (13 Dec 2026)
  const p2 = t.strategyTable('poe2')
  assert.ok(/^1\.0 /.test(p2.league), p2.league)
  assert.ok(/^PoE2 1\.0/.test(p2.unsure ?? '') && /estimate/.test(p2.unsure) && /10 maps/.test(p2.unsure))
  assert.ok(!/^Unsure/i.test(p2.unsure))
  // every PoE2 row says where its figures come from and how far to trust them
  // 20 Dec 2026 (Gerhard: "some of them are still on 0.5 … I need accuracy"): no PoE2 row
  // shows a 0.5 figure or a placeholder; Atlas tree chips are trees, not videos or list pages
  for (const s of p2.strategies) {
    assert.doesNotMatch(s.figures.label, /0\.5|placeholder/, `${s.id}: ${s.figures.label}`)
    assert.doesNotMatch(s.atlas, /names from 0\.5/, `${s.id}: atlas names`)
    for (const l of s.trees ?? []) assert.match(l.url, /^https:\/\/poeatlasplanner\.com\/poe2\/atlas-tree#p2=/, `${s.id}: ${l.label} is not a tree`)
  }
  for (const s of p2.strategies) assert.ok(s.figures?.label && /20\d\d/.test(s.figures.note), `${s.id}: figures note`)
  // empty table: own strategies still show
  const rows = m.adviseStrategies({ strategies: [], price, divine: 100, own: [{ name: 'Waystones', maps: 10, perHour: 50, perMap: 5, costPerMap: 1, minutesPerMap: 6 }] })
  assert.deepEqual(rows.map(r => r.basis), ['yours'])
})

test('advisor: unpriced tablet cost in divines counts as setup', () => {
  const s = def({ perMap: [{ name: 'Orb of Alchemy', qty: 1 }], divPerMap: 1, costDivPerMap: 0.2 })
  const [r] = m.adviseStrategies({ strategies: [s], price, divine: 100, own: [] })
  assert.equal(r.cost, 21)
  assert.equal(r.perMap, 79)
  const [n] = m.adviseStrategies({ strategies: [def({ drops: [{ name: 'Cheap', qty: 1 }], costDivPerMap: 0.2 })], price, divine: null, own: [] })
  assert.ok(n.missing.includes('Divine Orb'))
})

// Deathloom fork (atlas trees, 3 Dec 2026): each strategy's ready-made tree and links
test('strategy table: atlas trees are valid and the generator builds one', async () => {
  const g = await import('./.build/atlas-generator.mjs')
  const ids = new Set(g.CONTENTS.map(c => c.id))
  for (const game of ['poe1', 'poe2']) {
    for (const s of t.strategyTable(game).strategies) {
      for (const l of s.trees ?? []) {
        assert.ok(/^https:\/\//.test(l.url), `${s.id}: ${l.url}`)
        assert.ok(l.label && l.by && l.site, `${s.id}: credit missing`)
        assert.ok(new URL(l.url).hostname.endsWith(l.site), `${s.id}: site ${l.site} ≠ ${l.url}`)
      }
      assert.ok((s.trees ?? []).length <= 3, `${s.id}: at most 3 links`)
      if (game !== 'poe1' || !s.atlasTree) continue
      for (const c of s.atlasTree.contents) assert.ok(ids.has(c), `${s.id}: unknown content ${c}`)
      const r = g.generateAtlas({ contents: s.atlasTree.contents, sustain: true, budget: 0 })
      assert.ok(r.code && r.notables.length > 3, `${s.id}: tree has notables`)
    }
  }
  assert.ok(t.strategyTable('poe1').strategies.every(s => s.atlasTree && s.trees?.length), 'every PoE1 strategy has a tree')
})

// 17 Dec 2026 link review (Gerhard: "the strategy advisor still has 0.5 links in it"):
// the PoE2 rows link only 1.0 guides, and named guides carry a creator
test('strategy advisor: PoE2 rows link no 0.5 guides', () => {
  const p2 = t.strategyTable('poe2')
  for (const s of p2.strategies) {
    const links = [...s.sources, ...(s.trees ?? []).map(l => l.url), ...(s.guides ?? []).map(l => l.url)]
    for (const u of links) {
      assert.match(u, /^https:\/\/[^/]+\//, `${s.id}: ${u}`)
      assert.doesNotMatch(u, /055|mmoso|fubgun-atlas-tree-strats|0-5/, `${s.id}: old link ${u}`)
    }
    for (const g of s.guides ?? []) assert.ok(g.label && g.by && g.site, `${s.id}: guide needs a label and a creator`)
    for (const l of s.trees ?? []) assert.doesNotMatch(l.label, /\(0\.5\)/, `${s.id}: ${l.label}`)
    // chips are keyed by url
    const chips = [...(s.trees ?? []), ...(s.guides ?? [])].map(l => l.url)
    assert.equal(new Set(chips).size, chips.length, `${s.id}: two chips with one link`)
  }
})

// 20 Dec 2026: a strategy with no figure yet shows without profit, last, and never gets a label
test('advisor: rows with no figure yet sort last and get no label', () => {
  const a = def({ id: 'a', name: 'A', divPerMap: 1 })
  const b = def({ id: 'b', name: 'B', noFigure: true, perMap: [{ name: 'Cheap', qty: 1 }] })
  const rows = m.adviseStrategies({ strategies: [b, a], price, divine: 100, own: [] })
  assert.deepEqual(rows.map(r => r.id), ['a', 'b'])
  assert.equal(rows[1].noFigure, true)
  assert.equal(rows[1].perHour, 0)
  assert.deepEqual(rows[1].labels, [])
  assert.ok(rows[1].cost > 0)
  assert.deepEqual(m.topThree(rows).map(r => r.id), ['a'])
  // the player's own 10+ maps give it a figure
  const own = [{ name: 'B', maps: 10, perHour: 5000, perMap: 500, costPerMap: 1, minutesPerMap: 6 }]
  const mine = m.adviseStrategies({ strategies: [b, a], price, divine: 100, own })
  assert.equal(mine[0].id, 'b')
  assert.equal(mine[0].noFigure, false)
  assert.equal(mine[0].basis, 'yours')
})

// Graphify review on #619: a row with no figure never asks for the divine price for loot it
// doesn't count; its tablet cost in divines still does
test('advisor: no-figure rows ignore a stray divPerMap when the divine price is missing', () => {
  const [r] = m.adviseStrategies({ strategies: [def({ noFigure: true, divPerMap: 2 })], price, divine: null, own: [] })
  assert.ok(!r.missing.includes('Divine Orb'), r.missing.join())
  const [c] = m.adviseStrategies({ strategies: [def({ noFigure: true, costDivPerMap: 0.1, costNote: 'tablets' })], price, divine: null, own: [] })
  assert.ok(c.missing.includes('Divine Orb'))
})
