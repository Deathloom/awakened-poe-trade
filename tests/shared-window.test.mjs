// Deathloom fork (review item 8): one window for all pinned panels is the default
// for new settings only.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { NEW_SETTINGS_SHARED_WINDOW, savedSharedWindow } = await import('./.build/shared-window.mjs')

test('new settings start with one window for all pinned panels', () => {
  assert.equal(NEW_SETTINGS_SHARED_WINDOW, true)
})

test('saved settings keep their choice; no choice saved = one window per panel, as before', () => {
  assert.equal(savedSharedWindow(true), true)
  assert.equal(savedSharedWindow(false), false)
  assert.equal(savedSharedWindow(undefined), false)
  assert.equal(savedSharedWindow(null), false)
  assert.equal(savedSharedWindow('true'), false)
})
