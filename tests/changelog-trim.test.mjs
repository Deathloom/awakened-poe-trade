// Deathloom fork (idea 38): What's new ships only the newest versions
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { trimChangelog } from '../renderer/build/changelog-trim.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('keeps the header, Unreleased and the newest versions', () => {
  const text = '# Changelog\n\nintro\n\n## [Unreleased]\n- a\n\n## [1.0.3] - x\n- c\n\n## [1.0.2] - x\n- b\n\n## [1.0.1] - x\n- old\n'
  const out = trimChangelog(text, 2)
  assert.ok(out.includes('intro') && out.includes('- a') && out.includes('[1.0.3]') && out.includes('[1.0.2]'))
  assert.ok(!out.includes('[1.0.1]') && !out.includes('- old'))
  assert.ok(out.endsWith('<!-- left-out: 1.0.1 -->'))
})

test('the real changelog shrinks and keeps the newest version', () => {
  const text = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
  const out = trimChangelog(text, 10)
  const newest = /^## \[\d[^\]]*\]/m.exec(text)[0]
  assert.ok(out.includes(newest))
  assert.ok(out.length < text.length)
})

test('What\'s new still counts the versions left out of the build', async () => {
  const c = await import('./.build/changelog.mjs')
  const text = '## [1.0.5] - x\n- e\n<!-- left-out: 1.0.4 1.0.3 1.0.2 -->'
  assert.equal(c.leftOutSince('1.0.2', '1.0.5', text), 2)
  assert.equal(c.leftOutSince('1.0.5', '1.0.5', text), 0)
  assert.equal(c.leftOutSince('1.0.0', '1.0.5', '## [1.0.5] - x'), 0)
})
