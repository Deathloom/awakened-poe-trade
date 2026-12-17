// Deathloom fork (17 Dec 2026, idea 26): new-feature dots on tabs
import test from 'node:test'
import assert from 'node:assert/strict'
const n = await import('./.build/new-features.mjs')

const ALL = [
  { version: '1.0.112', where: 'reference/sheets', what: 'a' },
  { version: '1.0.112', where: 'settings', what: 'b' },
  { version: '1.0.111', where: 'mapping/session', what: 'old' }
]

test('only the running version shows, betas count as their release', () => {
  assert.deepEqual(n.unseen(ALL, '1.0.112-beta.2', new Set()).map(x => x.where), ['reference/sheets', 'settings'])
  assert.deepEqual(n.unseen(ALL, '1.0.113', new Set()), [])
  assert.deepEqual(n.unseen(ALL, 'garbage', new Set()), [])
})

test('a window tab has a dot while it or a sub-tab has something unseen', () => {
  const list = n.unseen(ALL, '1.0.112', new Set())
  assert.ok(n.newFor(list, 'reference'))
  assert.ok(n.newFor(list, 'reference', 'sheets'))
  assert.equal(n.newFor(list, 'reference', 'help'), undefined)
  assert.equal(n.newFor(list, 'mapping'), undefined)
  assert.ok(n.newFor(list, 'settings'))
})

test('opened tabs stay cleared', () => {
  const seen = new Set(['1.0.112:reference/sheets'])
  const list = n.unseen(ALL, '1.0.112', seen)
  assert.equal(n.newFor(list, 'reference'), undefined)
  assert.deepEqual([...n.parseSeen('["x",1,"y"]')], ['x', 'y'])
  assert.equal(n.parseSeen('{bad').size, 0)
})
