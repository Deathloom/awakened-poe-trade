// Deathloom fork (22 Dec ideas, #35): snap grid for panels and cards over the game (snap-grid.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const s = await import('./.build/snap-grid.mjs')

test('snap rounds to the grid and clamps to the screen; off leaves the spot as dragged', () => {
  assert.equal(s.snapPct(12.2, 5), 10)
  assert.equal(s.snapPct(13, 5), 15)
  assert.equal(s.snapPct(48.9, 2.5), 50)
  assert.equal(s.snapPct(51.2, 5), 50)
  assert.equal(s.snapPct(-3, 5), 0)
  assert.equal(s.snapPct(103, 2.5), 100)
  assert.equal(s.snapPct(12.34, 0), 12.34)
})

test('setting reads only the offered steps; grid CSS only when on', () => {
  assert.equal(s.parseSnap('2.5'), 2.5)
  assert.equal(s.parseSnap('5'), 5)
  assert.equal(s.parseSnap('7'), 0)
  assert.equal(s.parseSnap(null), 0)
  assert.equal(s.gridBackground(0), 'none')
  assert.match(s.gridBackground(5), /5% 5%/)
})
