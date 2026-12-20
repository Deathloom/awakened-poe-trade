import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseVersion, compareVersions, newestBeta, newestStable, addChangelogLine, cutRelease } from '../tools/release.mjs'

test('release tools: versions parse and sort, betas below their stable', () => {
  assert.deepEqual(parseVersion('v1.0.113-beta.4'), { major: 1, minor: 0, patch: 113, beta: 4 })
  assert.equal(parseVersion('1.0'), null)
  assert.ok(compareVersions('1.0.113-beta.4', '1.0.113') < 0)
  assert.ok(compareVersions('1.0.113-beta.10', '1.0.113-beta.9') > 0)
  assert.ok(compareVersions('1.0.112', '1.0.113-beta.1') < 0)
})

test('release tools: newest beta and stable from tag names', () => {
  const tags = ['v1.0.112', 'v1.0.113-beta.2', 'v1.0.113-beta.10', 'v1.0.111', 'v1.0.1130-beta.1', 'other']
  assert.equal(newestBeta(tags, '1.0.113'), 'v1.0.113-beta.10')
  assert.equal(newestBeta(tags, '1.0.114'), null)
  assert.equal(newestStable(tags), 'v1.0.112')
})

const LOG = '# Changelog\n\n## [Unreleased]\n\n### Fixed\n- a (#1)\n- b (#2)\n\n### Added\n- c (#3)\n\n## [1.0.111] - 2026-12-17\n\n### Fixed\n- old\n'

test('release tools: changelog line goes at the end of its section', () => {
  const out = addChangelogLine(LOG, 'Fixed', 'new fix', 9)
  assert.match(out, /- b \(#2\)\n- new fix \(#9\)\n\n### Added/)
  assert.match(out, /## \[1\.0\.111\][\s\S]*- old\n$/)
})

test('release tools: a missing section is created under Unreleased', () => {
  const out = addChangelogLine(LOG, 'Security', 'patched', null)
  assert.match(out, /- c \(#3\)\n\n### Security\n- patched\n\n## \[1\.0\.111\]/)
  assert.throws(() => addChangelogLine(LOG, 'Misc', 'x'))
})

test('release tools: cutting a release keeps an empty Unreleased on top', () => {
  const out = cutRelease(LOG, '1.0.113', '2026-12-21')
  assert.match(out, /## \[Unreleased\]\n\n## \[1\.0\.113\] - 2026-12-21\n\n### Fixed\n- a/)
  assert.throws(() => cutRelease(out, '1.0.113', '2026-12-21'))
})
