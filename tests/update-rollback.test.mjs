// Deathloom fork (1 Jan 2027, idea #45): go back one version (ipc/update-rollback.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { compareVersions, previousVersion, isHeld } = await import('./.build/update-rollback.mjs')

const rel = [
  { tag_name: 'v1.0.115', prerelease: false },
  { tag_name: 'v1.0.115-beta.3', prerelease: true },
  { tag_name: 'v1.0.115-beta.2', prerelease: true },
  { tag_name: 'v1.0.116-beta.1', prerelease: true, draft: true },
  { tag_name: 'v1.0.114', prerelease: false },
  { tag_name: 'nightly', prerelease: true }
]

test('test releases come before their stable release', () => {
  assert.equal(compareVersions('1.0.115-beta.3', '1.0.115'), -1)
  assert.equal(compareVersions('1.0.115-beta.10', '1.0.115-beta.9'), 1)
  assert.equal(compareVersions('v1.0.114', '1.0.114'), 0)
  assert.equal(compareVersions('1.1.0', '1.0.999'), 1)
})

test('previous version: newest published release older than the running one', () => {
  assert.equal(previousVersion('1.0.115', rel, true), '1.0.115-beta.3')
  assert.equal(previousVersion('1.0.115', rel, false), '1.0.114')
  assert.equal(previousVersion('1.0.115-beta.3', rel, true), '1.0.115-beta.2')
  assert.equal(previousVersion('1.0.114', rel, true), null)
})

test('the version gone back from is held until a newer one', () => {
  assert.equal(isHeld('1.0.115', '1.0.115'), true)
  assert.equal(isHeld('1.0.115-beta.3', '1.0.115'), true)
  assert.equal(isHeld('1.0.116-beta.1', '1.0.115'), false)
  assert.equal(isHeld('1.0.116', null), false)
})
