import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordDeath, deadlyHits, hitLine } from './.build/deadly-mods.mjs'

test('counts deaths and distinct maps per mod', () => {
  let s = {}
  s = recordDeath(s, ['Monsters deal #% extra Fire', 'Players have #% less Recovery'], 100, 1)
  s = recordDeath(s, ['Monsters deal #% extra Fire'], 100, 2)
  s = recordDeath(s, ['Monsters deal #% extra Fire', 'Monsters deal #% extra Fire'], 200, 3)
  assert.deepEqual(s['Monsters deal #% extra Fire'], { deaths: 3, maps: 2, lastRun: 200, last: 3 })
  assert.equal(s['Players have #% less Recovery'].deaths, 1)
})

test('warns only from two deaths, worst first', () => {
  let s = {}
  s = recordDeath(s, ['A', 'B'], 1, 1)
  s = recordDeath(s, ['A'], 2, 2)
  s = recordDeath(s, ['A', 'B'], 3, 3)
  const hits = deadlyHits(s, ['B', 'A', 'C'])
  assert.deepEqual(hits.map(h => h.mod), ['A', 'B'])
  assert.equal(hitLine(hits[0]), '3 deaths in 3 maps with this mod')
  assert.equal(deadlyHits(s, ['C']).length, 0)
})

test('forget removes only the named mods', async () => {
  const { forgetMods } = await import('./.build/deadly-mods.mjs')
  const s = forgetMods({ A: { deaths: 2, maps: 1, lastRun: 1, last: 1 }, B: { deaths: 3, maps: 2, lastRun: 2, last: 2 } }, ['A'])
  assert.deepEqual(Object.keys(s), ['B'])
})
