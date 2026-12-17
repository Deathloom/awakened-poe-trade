#!/usr/bin/env node
// Deathloom fork (idea 47): a PR into dev has to add a line under ## [Unreleased]
// in CHANGELOG.md (CLAUDE.md rule). Run by the Tests workflow on pull requests.
// Use: node tools/check-changelog.mjs <base ref>   e.g. FETCH_HEAD
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// the "- " lines between ## [Unreleased] and the next ## heading
export function unreleasedLines (text) {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => /^## \[Unreleased\]/.test(l))
  if (start < 0) return []
  const out = []
  for (const l of lines.slice(start + 1)) {
    if (/^## /.test(l)) break
    if (/^- \S/.test(l)) out.push(l.trim())
  }
  return out
}

// true when the new text has an Unreleased line the old one didn't
export function addsUnreleasedLine (oldText, newText) {
  const before = new Set(unreleasedLines(oldText))
  return unreleasedLines(newText).some((l) => !before.has(l))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const base = process.argv[2]
  if (!base) { console.log('Use: node tools/check-changelog.mjs <base ref>'); process.exit(2) }
  let old = ''
  try { old = execFileSync('git', ['show', `${base}:CHANGELOG.md`], { encoding: 'utf8' }) } catch { /* new file */ }
  if (addsUnreleasedLine(old, readFileSync('CHANGELOG.md', 'utf8'))) {
    console.log('CHANGELOG.md has a new line under Unreleased.')
  } else {
    console.log('::error file=CHANGELOG.md::Add a line under "## [Unreleased]" saying what this PR changes, ending with (#PR number). For a PR that needs none, add the label "no changelog".')
    process.exit(1)
  }
}
