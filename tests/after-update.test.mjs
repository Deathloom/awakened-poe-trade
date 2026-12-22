// Deathloom fork (100 ideas #94): the health check after an update.
import test from 'node:test'
import assert from 'node:assert/strict'

const a = await import('./.build/after-update.mjs')

test('only after a real update', () => {
  assert.ok(a.updatedSince('1.0.112\n', '1.0.113-beta.5'))
  assert.ok(!a.updatedSince(null, '1.0.113'), 'first install')
  assert.ok(!a.updatedSince('1.0.113', '1.0.113'))
  assert.ok(!a.updatedSince('garbage', '1.0.113'))
})

test('names the problems, warnings left out', () => {
  assert.equal(a.afterUpdateText('1.0.113', [{ name: 'Game log', ok: true, detail: '' }, { name: 'Hotkeys', ok: false, warn: true, detail: '' }]), null)
  const t = a.afterUpdateText('1.0.113', [{ name: 'Path of Building', ok: false, detail: '' }, { name: 'Game log', ok: false, detail: '' }])
  assert.equal(t, 'Orbhoarder 1.0.113: the check after the update found 2 problems (Path of Building, Game log). Settings → Troubleshooting shows what to do.')
})
