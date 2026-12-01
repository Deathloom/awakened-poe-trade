// Deathloom fork (W11): death recap card.
import test from 'node:test'
import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
}

const m = await import('./.build/death-recap.mjs')

const T = 1_000_000_000
function session (over = {}) {
  return {
    start: T - 3600_000, lastAt: T, mechanics: {}, deaths: 2, trades: 0, loads: [], loadCount: 0, disconnects: [], levels: {},
    maps: [{ code: 'MapWorldsStrand', name: 'Strand', level: 81, seed: '7', start: T - 300_000, ms: 60_000, deaths: 2, mechanics: [] }],
    here: { seed: '7', code: 'MapWorldsStrand', at: T - 120_000, mechanics: [], name: 'Strand' },
    ...over
  }
}

test('death recap: in a map, with the map checked just before', () => {
  const note = { at: T - 400_000, name: 'Strand Map', risky: [{ text: 'Monsters reflect 18% of Elemental Damage', reason: 'elemental build' }] }
  const r = m.deathRecap(session(), note, T)
  assert.equal(r.where, 'Strand')
  assert.equal(r.level, 81)
  assert.equal(r.inMap, true)
  assert.equal(r.mapDeaths, 2)
  assert.equal(r.sessionDeaths, 2)
  assert.equal(r.mapMs, 180_000)
  assert.equal(r.checked, note)
  assert.match(r.tips[0], /1 mod marked dangerous/)
  assert.match(r.tips[1], /2 deaths in this map/)
})

test('death recap: an old map check or one done elsewhere is not shown', () => {
  const old = { at: T - 300_000 - 31 * 60_000, name: 'Old', risky: [] }
  assert.equal(m.deathRecap(session(), old, T).checked, null)
  const town = session({ here: { seed: 'x', code: '1_1_town', at: T - 5000, mechanics: [], name: 'Lioneye\'s Watch' }, deaths: 1 })
  const r = m.deathRecap(town, { at: T - 1000, name: 'X', risky: [] }, T)
  assert.equal(r.inMap, false)
  assert.equal(r.checked, null)
  assert.equal(r.mapMs, null)
  assert.equal(r.where, 'Lioneye\'s Watch')
  assert.deepEqual(r.tips, [])
})

test('death recap: map check note round-trips; switch defaults on', () => {
  assert.equal(m.loadMapCheckNote(), null)
  m.saveMapCheckNote({ at: 5, name: 'A', risky: Array.from({ length: 12 }, (_, i) => ({ text: `m${i}`, reason: 'r' })) })
  const n = m.loadMapCheckNote()
  assert.equal(n.name, 'A')
  assert.equal(n.risky.length, 8, 'kept short')
  assert.equal(m.deathRecapOn(), true)
  m.setDeathRecapOn(false)
  assert.equal(m.deathRecapOn(), false)
  assert.equal(m.fmtMinutes(185_000), '3 min 5 s')
  assert.equal(m.fmtMinutes(9_000), '9 s')
})
