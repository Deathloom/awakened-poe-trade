import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parsePins, togglePin, sortPinned, MAX_PINS } from './.build/menu-pins.mjs'

test('menu pins: pinned panels come first in pin order, the rest keep their order (idea 32)', () => {
  const items = ['a', 'b', 'c', 'd']
  assert.deepEqual(sortPinned(items, x => x, ['c', 'a']), ['c', 'a', 'b', 'd'])
  assert.deepEqual(sortPinned(items, x => x, []), items)
  assert.deepEqual(sortPinned(items, x => x, ['zz']), items)
})

test('menu pins: toggle, limit and parsing', () => {
  assert.deepEqual(togglePin(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(togglePin(['a', 'b'], 'a'), ['b'])
  const many = Array.from({ length: MAX_PINS }, (_, i) => `p${i}`)
  const more = togglePin(many, 'new')
  assert.equal(more.length, MAX_PINS)
  assert.equal(more[more.length - 1], 'new')
  assert.ok(!more.includes('p0'))
  assert.deepEqual(parsePins('["a","a",3,"b"]'), ['a', 'b'])
  assert.deepEqual(parsePins('nope'), [])
  assert.deepEqual(parsePins(null), [])
})
