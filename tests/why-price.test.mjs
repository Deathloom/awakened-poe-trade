// Deathloom fork (1 Jan 2027, idea C5): why this price (renderer/src/web/price-check/why-price)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { whyPrice, whyLine } = await import('./.build/why-price.mjs')

test('kept and left-out mods, with ranges and reasons, groups flattened', () => {
  const w = whyPrice([
    { text: '+# to maximum Life', disabled: false, roll: { min: 80, max: '' } },
    { text: '#% increased  Attack Speed', disabled: false, roll: { min: 10, max: 12 } },
    { text: 'Adds # to # Fire Damage', disabled: true },
    { text: '#% to Cold Resistance', disabled: false, hidden: 'Only in PoE1' },
    { group: 'one', meta: { text: 'count', disabled: false }, stats: [{ text: 'Hybrid', disabled: false, roll: { min: 5, max: 5 } }] },
    { text: '', disabled: false }
  ])
  assert.deepEqual(w.kept, [
    { text: '+# to maximum Life', range: '80 or more' },
    { text: '#% increased Attack Speed', range: '10 to 12' },
    { text: 'Hybrid', range: '5' }
  ])
  assert.deepEqual(w.dropped.map(d => [d.text, d.why]), [
    ['Adds # to # Fire Damage', 'left out (unticked, or not worth searching for)'],
    ['#% to Cold Resistance', 'Only in PoE1']
  ])
  assert.equal(whyLine(w), 'Searched with 3 of 5 mods')
  assert.equal(whyLine(whyPrice([])), 'Searched by name and base only')
})
