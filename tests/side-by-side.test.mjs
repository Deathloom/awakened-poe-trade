// Deathloom fork (22 Dec ideas, #40): large-screen layout (side-by-side.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const s = await import('./.build/side-by-side.mjs')

test('only on with the setting, a wide window and more than one sub-tab', () => {
  assert.equal(s.sideBySideOn('wide', 2560, 4), true)
  assert.equal(s.sideBySideOn('wide', 1920, 4), false)
  assert.equal(s.sideBySideOn('off', 3840, 4), false)
  assert.equal(s.sideBySideOn(undefined, 3840, 4), false)
  assert.equal(s.sideBySideOn('wide', 3840, 1), false)
})

test('the right side: saved pick, else the next sub-tab, never the left one', () => {
  const ids = ['atlas', 'session', 'farm', 'split']
  assert.equal(s.secondSub(ids, 'session', 'split'), 'split')
  assert.equal(s.secondSub(ids, 'session', 'session'), 'farm')
  assert.equal(s.secondSub(ids, 'split', undefined), 'atlas')
  assert.equal(s.secondSub(ids, 'atlas', 'gone'), 'session')
  assert.equal(s.secondSub(['only'], 'only', undefined), undefined)
})

test('saved picks read back safely', () => {
  assert.deepEqual(s.parseSideSaved('{"mapping":"farm","x":3}'), { mapping: 'farm' })
  assert.deepEqual(s.parseSideSaved('bad'), {})
  assert.deepEqual(s.parseSideSaved(null), {})
})
