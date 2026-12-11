// Deathloom fork (backlog #31): vendor-trash filter
import test from 'node:test'
import assert from 'node:assert/strict'
const vt = await import('./.build/vendor-trash.mjs')

const now = new Date('2026-12-11T12:00:00Z')

test('cheapFind: under one small unit, no uniques, safe names only', () => {
  assert.deepEqual(vt.cheapFind(' Orb of Transmutation ', 0.2, 'chaos', false, now), { base: 'Orb of Transmutation', each: 0.2, unit: 'chaos', at: now.toISOString() })
  assert.equal(vt.cheapFind('Chaos Orb', 1, 'chaos', false, now), null)
  assert.equal(vt.cheapFind('Leather Belt', 0.5, 'chaos', true, now), null)
  assert.equal(vt.cheapFind('Bad"Name', 0.5, 'exalted', false, now), null)
  assert.equal(vt.cheapFind('Rain of Tarot', 0, 'chaos', false, now), null)
  assert.equal(vt.cheapFind('Rain of Tarot', NaN, 'chaos', false, now), null)
})

test('pushCheap, dropCheap, parseCheap', () => {
  const a = vt.cheapFind('Rain of Tarot', 0.3, 'chaos', false, now)
  const b = vt.cheapFind('Her Mask', 0.1, 'chaos', false, now)
  let list = vt.pushCheap([], a)
  list = vt.pushCheap(list, b)
  list = vt.pushCheap(list, { ...a, each: 0.4 })
  assert.deepEqual(list.map(f => [f.base, f.each]), [['Rain of Tarot', 0.4], ['Her Mask', 0.1]])
  for (let i = 0; i < 20; i++) list = vt.pushCheap(list, { ...a, base: `Card ${String.fromCharCode(65 + i)}` })
  assert.equal(list.length, vt.MAX_CHEAP)
  assert.deepEqual(vt.dropCheap([a, b], 'her mask').map(f => f.base), ['Rain of Tarot'])
  assert.deepEqual(vt.parseCheap(JSON.stringify([a, { ...b, unit: 'divine' }, { ...b, base: '<x>' }, null, 3])), [a])
  assert.deepEqual(vt.parseCheap('nope'), [])
  assert.deepEqual(vt.parseCheap(null), [])
})

test('hiddenByEdit and offerable: newest whole-base edit wins', () => {
  const a = vt.cheapFind('Rain of Tarot', 0.3, 'chaos', false, now)
  const b = vt.cheapFind('Her Mask', 0.1, 'chaos', false, now)
  const hide = { base: 'rain of tarot', show: false }
  assert.equal(vt.hiddenByEdit('Rain of Tarot', [hide]), true)
  assert.equal(vt.hiddenByEdit('Rain of Tarot', [hide, { base: 'Rain of Tarot', show: true }]), false)
  assert.equal(vt.hiddenByEdit('Rain of Tarot', [{ ...hide, rarity: 'Normal' }]), false)
  assert.equal(vt.hiddenByEdit('Rain of Tarot', [{ base: '', show: false, rule: { line: 1, hash: 'x' } }]), false)
  assert.deepEqual(vt.offerable([a, b], [hide]).map(f => f.base), ['Her Mask'])
})
