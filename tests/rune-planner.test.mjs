// Deathloom fork (P3): PoE2 rune / soul core planner helpers.
import test from 'node:test'
import assert from 'node:assert/strict'
const rp = await import('./.build/rune-planner.mjs')

const cmp = (dps, ehp) => ({
  header: 'Equipping this item in Boots will give you:',
  summary: [
    ...(dps != null ? [{ stat: 'CombinedDPS', label: 'DPS', old: 100, new: 100 + dps, diff: dps, pct: dps }] : []),
    ...(ehp != null ? [{ stat: 'TotalEHP', label: 'eHP', old: 100, new: 100 + ehp, diff: ehp, pct: ehp }] : [])
  ]
})

test('rune planner: candidates are priced runes, soul cores and idols, cheapest first, one per name', () => {
  const c = rp.runeCandidates([
    { category: 'runes', name: 'Greater Iron Rune', chaos: 3 },
    { category: 'runes', name: 'Greater Iron Rune', chaos: 2 },
    { category: 'soul-cores', name: 'Soul Core of Tacati', chaos: 1 },
    { category: 'idols', name: 'Idol of X', chaos: 0 },
    { category: 'currency', name: 'Exalted Orb', chaos: 1 }
  ])
  assert.deepEqual(c, [{ name: 'Soul Core of Tacati', price: 1 }, { name: 'Greater Iron Rune', price: 2 }])
})

test('rune planner: socketed items only, weapon swap left out', () => {
  const items = [
    { slot: 'Boots', group: 'gear', sockets: 2 },
    { slot: 'Ring 1', group: 'gear' },
    { slot: 'Weapon 1 Swap', group: 'swap', sockets: 2 }
  ]
  assert.deepEqual(rp.socketedItems(items).map(i => i.slot), ['Boots'])
})

test('rune planner: socket worth flips the sign of "emptied", options go in an empty socket first', () => {
  const w = rp.socketWorths(['Iron Rune', 'Desert Rune'], [cmp(-4, null), cmp(null, -2)])
  assert.deepEqual(w.map(x => x.worth), [4, 1])
  assert.equal(rp.weakestSocket(w), 2, 'Desert Rune is worth least')
  assert.equal(rp.weakestSocket(rp.socketWorths(['Iron Rune', 'None'], [cmp(-4), { header: '', summary: [] }])), 2)
  assert.equal(rp.weakestSocket(rp.socketWorths(['None', 'None'], [])), 1)
})

test('rune planner: options ranked by gain per 100, no gain or no price dropped', () => {
  const prices = new Map([['A', 10], ['B', 1], ['C', 5], ['D', 2]])
  const ranked = rp.rankRuneOptions([
    { ...cmp(5, null), name: 'A' },
    { ...cmp(1, null), name: 'B' },
    { ...cmp(0.01, null), name: 'C' },
    { ...cmp(3, null), name: 'E' }
  ], prices)
  assert.deepEqual(ranked.map(o => o.name), ['B', 'A'])
  assert.equal(ranked[0].perHundred, 100)
  assert.equal(rp.strongestOption(ranked).name, 'A')
  const plans = [
    { item: { slot: 'Boots' }, worths: [], socket: 1, options: ranked },
    { item: { slot: 'Gloves' }, worths: [], socket: 1, options: [] },
    { item: { slot: 'Helmet' }, worths: [], socket: 1, options: [{ name: 'X', price: 1, impact: { score: 2 }, perHundred: 200 }] }
  ]
  assert.deepEqual(rp.bestBuys(plans).map(b => b.plan.item.slot), ['Helmet', 'Boots'])
})
