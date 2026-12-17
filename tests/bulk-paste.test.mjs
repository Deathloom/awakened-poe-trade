import { test } from 'node:test'
import assert from 'node:assert/strict'
const bs = await import('./.build/bulk-sell.mjs')

test('paste list: counts in front, behind, with x, colon or tab', () => {
  const got = bs.parsePastedList('20x Chaos Orb\nDivine Orb x3\n- Exalted Orb: 40\nOrb of Alchemy 15\nGemcutter\'s Prism\t7\n\nMirror of Kalandra\n1,000 Orb of Transmutation\nchaos orb 5')
  assert.deepEqual(got, [
    { name: 'Chaos Orb', qty: 25 },
    { name: 'Divine Orb', qty: 3 },
    { name: 'Exalted Orb', qty: 40 },
    { name: 'Orb of Alchemy', qty: 15 },
    { name: 'Gemcutter\'s Prism', qty: 7 },
    { name: 'Mirror of Kalandra', qty: 1 },
    { name: 'Orb of Transmutation', qty: 1000 }
  ])
})

test('paste list: matches exact names first, then names that start with it', () => {
  const listings = [{ name: 'Chaos Orb' }, { name: 'Divine Orb' }, { name: 'Orb of Alchemy' }]
  const r = bs.matchPasted([{ name: 'divine orb', qty: 2 }, { name: 'Orb of Alch', qty: 1 }, { name: 'Fake Orb', qty: 9 }, { name: 'Orb', qty: 1 }], listings)
  assert.deepEqual(r.found.map(f => [f.listing.name, f.line.qty]), [['Divine Orb', 2], ['Orb of Alchemy', 1]])
  assert.deepEqual(r.missed, ['Fake Orb', 'Orb'])
})
