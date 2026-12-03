// Deathloom fork (error log): the log file is capped and rotated, secrets are taken out.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, statSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { LogFile } = await import('./.build/log-file.mjs')

test('log file: rotates and never holds more than (keep + 1) files of maxBytes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'oh-log-'))
  try {
    const log = new LogFile(dir, { maxBytes: 1000, keep: 2 })
    for (let i = 0; i < 500; ++i) log.append(`error [test] line ${i} ${'x'.repeat(40)}`)
    const files = readdirSync(dir).sort()
    assert.deepEqual(files, ['orbhoarder.1.log', 'orbhoarder.2.log', 'orbhoarder.log'])
    for (const f of files) assert.ok(statSync(join(dir, f)).size <= 1000, `${f} over the cap`)
    // newest line is in the current file, oldest ones are gone
    assert.match(readFileSync(join(dir, 'orbhoarder.log'), 'utf8'), /line 499 /)
    assert.doesNotMatch(log.readAll(), /line 0 /)
    assert.match(log.readAll(), /line 499 /)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('log file: one huge entry is cut, tokens and the home folder are taken out', () => {
  const dir = mkdtempSync(join(tmpdir(), 'oh-log-'))
  try {
    const log = new LogFile(dir, { maxBytes: 4000, keep: 1, home: 'C:\\Users\\Someone' })
    log.append('warn [scan] ' + 'y'.repeat(10000))
    log.append('error [main] failed at C:\\Users\\Someone\\AppData\\x.js with POESESSID=0123456789abcdef0123456789abcdef')
    const text = readFileSync(join(dir, 'orbhoarder.log'), 'utf8')
    assert.ok(text.length < 2000)
    assert.match(text, /…\(cut\)/)
    assert.doesNotMatch(text, /Someone/)
    assert.doesNotMatch(text, /0123456789abcdef0123456789abcdef/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('log file: a folder that cannot be written does not throw', () => {
  const dir = mkdtempSync(join(tmpdir(), 'oh-log-'))
  try {
    // a file where the folder should be
    const log = new LogFile(join(dir, 'orbhoarder.log', 'sub'), { maxBytes: 1000 })
    log.append('x')
    new LogFile(dir).append('y')
    assert.doesNotThrow(() => log.append('error [test] still fine'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
