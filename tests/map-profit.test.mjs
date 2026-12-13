// Deathloom fork (backlog #24): map check profit from your Farming log.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/map-profit.mjs')
const NOW = 100 * 86_400_000
let n = 0
const run = (code, over = {}) => ({ id: `${++n}|${code}|${n}`, strategy: 'Essence', mechanics: [], loot: 60, cost: 10, ms: 6 * 60_000, at: NOW - 86_400_000, ...over })
const STRAND = 'Item Class: Maps\nRarity: Magic\nFecund Strand Map of Bloodlines\n--------\nMap Tier: 16'

test('map names from area codes', () => {
  assert.equal(m.codeName('MapWorldsLavaChamber'), 'Lava Chamber')
  assert.equal(m.codeName('MapWorldsStrand'), 'Strand')
  assert.equal(m.codeName('MapSteamingSprings'), 'Steaming Springs')
  assert.equal(m.mapNameOf('Strand Map', STRAND, false), 'Strand')
  assert.equal(m.mapNameOf('Crimson Temple Map', 'Rarity: Normal\nCrimson Temple Map', false), 'Crimson Temple')
  assert.equal(m.mapNameOf('Atoll Map', 'Rarity: Unique\nMaelström of Chaos\nAtoll Map', true), null)
  assert.equal(m.mapNameOf('Strand Map', 'Rarity: Normal\nBlight-ravaged Strand Map', false), null)
  assert.equal(m.mapNameOf(undefined, STRAND, false), null)
})

test('this map first, when there are 3 runs of it', () => {
  const runs = [run('MapWorldsStrand'), run('MapWorldsStrand', { loot: 110 }), run('MapWorldsStrand', { loot: 30 }), run('MapWorldsCrimsonTemple', { loot: 999 })]
  const p = m.predictMapProfit(runs, 'Strand', 'Essence', NOW)
  assert.equal(p.basis, 'map')
  assert.equal(p.label, 'Strand')
  assert.equal(p.maps, 3)
  assert.equal(p.perMap, 56.666666666666664)
  assert.equal(Math.round(p.perHour), 567)
  assert.equal(p.minutesPerMap, 6)
})

test('else the strategy, else recent maps, else nothing', () => {
  const five = Array.from({ length: 5 }, () => run('MapWorldsCrimsonTemple', { strategy: 'Harvest' }))
  assert.equal(m.predictMapProfit(five, 'Strand', 'Harvest', NOW).basis, 'strategy')
  assert.equal(m.predictMapProfit(five, 'Strand', 'Essence', NOW).basis, 'recent')
  assert.equal(m.predictMapProfit(five.slice(0, 4), 'Strand', 'Harvest', NOW), null)
  // old runs don't count
  assert.equal(m.predictMapProfit(five.map(r => ({ ...r, at: NOW - 40 * 86_400_000 })), 'Strand', 'Harvest', NOW), null)
})

test('PoE2 waystone: no map name, strategy runs', () => {
  const five = Array.from({ length: 5 }, () => run('MapSteamingSprings', { strategy: 'Breach' }))
  const p = m.predictMapProfit(five, null, 'Breach', NOW)
  assert.equal(p.basis, 'strategy')
})

test('broken runs are skipped; league filter', () => {
  const runs = [run('MapWorldsStrand'), run('MapWorldsStrand', { ms: 0 }), run('MapWorldsStrand', { loot: NaN }), run('MapWorldsStrand', { league: 'Old' }), run('MapWorldsStrand', { league: 'Now' })]
  assert.equal(m.predictMapProfit(runs, 'Strand', 'x', NOW).maps, 3)
  assert.equal(m.predictMapProfit(runs, 'Strand', 'x', NOW, 'Now'), null)
  assert.equal(m.predictMapProfit([...runs, run('MapWorldsStrand')], 'Strand', 'x', NOW, 'Now').maps, 3)
})

test('a shorter map name never stands in; no strategy set counts as one', () => {
  const temple = Array.from({ length: 5 }, () => run('MapWorldsTemple', { strategy: 'No strategy set' }))
  assert.equal(m.predictMapProfit(temple, 'Crimson Temple', '', NOW).basis, 'strategy')
  assert.equal(m.predictMapProfit(temple, 'Crimson Temple', '', NOW).label, 'No strategy set')
})
