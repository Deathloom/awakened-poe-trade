// Deathloom fork (idea 47): the changelog line check on pull requests
import test from 'node:test'
import assert from 'node:assert/strict'
import { unreleasedLines, addsUnreleasedLine } from '../tools/check-changelog.mjs'

const OLD = '# Changelog\n\n## [Unreleased]\n\n### Added\n- One thing (#1)\n\n## [1.0.0] - 2026-01-01\n- Old (#0)\n'

test('check-changelog: reads only the Unreleased lines', () => {
  assert.deepEqual(unreleasedLines(OLD), ['- One thing (#1)'])
  assert.deepEqual(unreleasedLines('no heading'), [])
})

test('check-changelog: a new Unreleased line passes, anything else fails', () => {
  assert.equal(addsUnreleasedLine(OLD, OLD.replace('- One thing (#1)', '- One thing (#1)\n- Two (#2)')), true)
  assert.equal(addsUnreleasedLine(OLD, OLD), false)
  assert.equal(addsUnreleasedLine(OLD, OLD.replace('- Old (#0)', '- Old (#0)\n- Sneaky (#3)')), false)
  assert.equal(addsUnreleasedLine('', OLD), true)
})
