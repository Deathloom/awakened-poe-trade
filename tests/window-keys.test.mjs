// Deathloom fork (100 ideas #70, #84): sub-tab keys and the window keys list
import test from 'node:test'
import assert from 'node:assert/strict'
const W = await import('./.build/window-keys.mjs')
const k = (o) => ({ key: '', code: '', ctrlKey: false, shiftKey: false, altKey: false, ...o })

test('Ctrl+1–9 and Ctrl+Tab pick sub-tabs of the open tab', () => {
  const ids = ['a', 'b', 'c']
  assert.equal(W.subForKey(ids, 'a', k({ ctrlKey: true, code: 'Digit2' })), 'b')
  assert.equal(W.subForKey(ids, 'a', k({ ctrlKey: true, code: 'Digit9' })), null, 'no 9th sub-tab')
  assert.equal(W.subForKey(ids, 'c', k({ ctrlKey: true, key: 'Tab' })), 'a', 'wraps')
  assert.equal(W.subForKey(ids, 'a', k({ ctrlKey: true, shiftKey: true, key: 'Tab' })), 'c')
  assert.equal(W.subForKey(ids, 'a', k({ code: 'Digit2' })), null, 'needs Ctrl')
  assert.equal(W.subForKey(ids, 'a', k({ ctrlKey: true, altKey: true, code: 'Digit2' })), null)
  assert.equal(W.subForKey([], undefined, k({ ctrlKey: true, code: 'Digit1' })), null)
})

test('? opens the list unless you are typing', () => {
  assert.ok(W.isHelpKey(k({ key: '?' }), false))
  assert.ok(!W.isHelpKey(k({ key: '?' }), true))
  assert.ok(W.isTypingTarget({ tagName: 'input', type: 'search' }))
  assert.ok(!W.isTypingTarget({ tagName: 'INPUT', type: 'checkbox' }))
  assert.ok(W.isTypingTarget({ tagName: 'DIV', isContentEditable: true }))
  assert.ok(W.windowKeys('Ctrl + K').some(x => x.keys === 'Ctrl + K'))
})

test('100 ideas #76: views for window 2 go to window 2 only', () => {
  assert.ok(W.viewForThisWindow(2, true)); assert.ok(!W.viewForThisWindow(2, false))
  assert.ok(W.viewForThisWindow(undefined, false)); assert.ok(!W.viewForThisWindow(undefined, true))
})
