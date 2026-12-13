// Deathloom fork (review item 8): which windows load the PoE1 item/stat data at start.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { wantsPoe1Data, PANELS_WITHOUT_ITEM_DATA } = await import('./.build/poe1-data-policy.mjs')

test('overlay, Orbhoarder windows and phone page: PoE1 loads it, PoE2 does not', () => {
  assert.equal(wantsPoe1Data({ hudPanel: null }, 'poe1'), true)
  assert.equal(wantsPoe1Data({ hudPanel: null }, 'poe2'), false)
})

test('pinned panels that look items up follow the game', () => {
  for (const panel of ['trades', 'gear', 'market', 'overview', 'money', 'board', 'search', 'progress', 'all']) {
    assert.equal(wantsPoe1Data({ hudPanel: panel }, 'poe1'), true, panel)
    assert.equal(wantsPoe1Data({ hudPanel: panel }, 'poe2'), false, panel)
  }
})

test('pinned panels that never read item data skip it in both games', () => {
  assert.deepEqual([...PANELS_WITHOUT_ITEM_DATA].sort(), ['atlas', 'cheats', 'guide', 'session', 'tree'])
  for (const panel of PANELS_WITHOUT_ITEM_DATA) {
    assert.equal(wantsPoe1Data({ hudPanel: panel }, 'poe1'), false, panel)
    assert.equal(wantsPoe1Data({ hudPanel: panel }, 'poe2'), false, panel)
  }
})

test('an unknown game value counts as PoE1 (as asGame does)', () => {
  assert.equal(wantsPoe1Data({ hudPanel: null }, undefined), true)
  assert.equal(wantsPoe1Data({ hudPanel: null }, ''), true)
})
