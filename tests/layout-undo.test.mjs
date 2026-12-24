// Deathloom fork (100 ideas #74, #82): Dashboard layout undo and panel search.
import test from 'node:test'
import assert from 'node:assert/strict'

const u = await import('./.build/layout-undo.mjs')
const f = await import('./.build/panel-find.mjs')

test('undo stack: newest last, no doubles, capped', () => {
  let s = u.pushUndo([], 'a')
  s = u.pushUndo(s, 'a')
  s = u.pushUndo(s, 'b')
  assert.deepEqual(s, ['a', 'b'])
  const r = u.popUndo(s)
  assert.equal(r.snapshot, 'b'); assert.deepEqual(r.stack, ['a'])
  assert.deepEqual(u.popUndo([]), { stack: [], snapshot: null })
  let big = []
  for (let i = 0; i < 30; i++) big = u.pushUndo(big, String(i))
  assert.equal(big.length, u.MAX_UNDO); assert.equal(big[0], '10')
})

test('panel search: words in the name first, then in the help line', () => {
  const list = [{ id: 'session', label: 'This session' }, { id: 'pace', label: 'Levelling pace' }, { id: 'atlas', label: 'Atlas tree' }]
  const help = { pace: { text: 'Act splits, deaths and <b>levels per hour</b>' }, atlas: { text: 'Atlas tree builds, step along one.' } }
  assert.deepEqual(f.findPanels(list, 'session').map(p => p.id), ['session'])
  assert.deepEqual(f.findPanels(list, 'deaths', help).map(p => p.id), ['pace'], 'help text counts')
  assert.deepEqual(f.findPanels(list, 'tree').map(p => p.id), ['atlas'])
  assert.deepEqual(f.findPanels(list, 'TREE step', help).map(p => p.id), ['atlas'])
  assert.equal(f.findPanels(list, '  ').length, 3)
  assert.deepEqual(f.findPanels(list, 'zzz'), [])
})
