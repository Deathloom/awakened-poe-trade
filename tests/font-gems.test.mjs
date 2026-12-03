// Deathloom fork (W10): Divine Font versions of a gem.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/font-gems.mjs')

const P = {
  'Cleave|20/20': 2,
  'Cleave|1': 1,
  'Cleave of Rage|20/20': 40,
  'Cleave of Rage|1': 30,
  'Cleave of Fury|1': 5
}
const price = (name, v) => P[`${name}|${v}`] ?? null

test('font gems: same variant first, level 1 as a marked fallback, dearest first', () => {
  const rows = m.fontRows('Cleave', ['Cleave of Rage', 'Cleave of Fury', 'Cleave of Nothing'], 'Cleave', '20/20', price)
  assert.deepEqual(rows, [
    { name: 'Cleave of Rage', chaos: 40, fallback: false, current: false },
    { name: 'Cleave of Fury', chaos: 5, fallback: true, current: false },
    { name: 'Cleave', chaos: 2, fallback: false, current: true },
    { name: 'Cleave of Nothing', chaos: null, fallback: false, current: false }
  ])
  assert.deepEqual(m.fontBest(rows, 'Cleave'), { name: 'Cleave of Rage', gain: 38 })
})

test('font gems: checked transfigured gem is marked; no fallback loop for level 1', () => {
  const rows = m.fontRows('Cleave', ['Cleave of Rage'], 'Cleave of Rage', '1', price)
  assert.equal(rows.find(r => r.current).name, 'Cleave of Rage')
  assert.ok(rows.every(r => !r.fallback))
  assert.deepEqual(m.fontRows('Cleave', [], 'Cleave', '1', price), [], 'no versions: nothing')
})

test('font gems: best with no normal price has no gain; none priced gives null', () => {
  const rows = m.fontRows('Cleave', ['Cleave of Rage'], 'Cleave', '21/23c', () => null)
  assert.equal(m.fontBest(rows, 'Cleave'), null)
  const only = m.fontRows('X', ['X of Y'], 'X', '1', (n) => (n === 'X of Y' ? 3 : null))
  assert.deepEqual(m.fontBest(only, 'X'), { name: 'X of Y', gain: null })
})
