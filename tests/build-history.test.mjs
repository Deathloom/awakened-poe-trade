// Deathloom fork (B2): earlier versions of your own builds.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const m = await import('./.build/build-history.mjs')

test('build history: slug is per build, case-insensitive, safe', () => {
  assert.equal(m.historySlug('3.30/Witch.xml'), m.historySlug('3.30\\WITCH.xml'))
  assert.notEqual(m.historySlug('a/b.xml'), m.historySlug('a_b.xml'))
  assert.match(m.historySlug('../../evil.xml'), /^[a-z0-9_-]+$/)
})

test('build history: versions newest first, prune keeps the newest', () => {
  const v = m.versionsFrom([{ name: '1700000000000.xml', size: 1 }, { name: 'x.txt', size: 1 }, { name: '1700000005000.xml', size: 2 }])
  assert.deepEqual(v.map(x => x.at), [1700000005000, 1700000000000])
  assert.deepEqual(m.toPrune(v, 1).map(x => x.at), [1700000000000])
})

test('build history: snapshot skips copies, restore keeps current first', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'bh-'))
  try {
    const h = new m.BuildHistory(path.join(dir, 'hist'))
    const file = path.join(dir, 'b.xml')
    await writeFile(file, 'one')
    assert.equal(await h.snapshot('b.xml', file, 1700000000000), true)
    assert.equal(await h.snapshot('b.xml', file, 1700000001000), false)
    await writeFile(file, 'two')
    assert.equal(await h.snapshot('b.xml', file, 1700000002000), true)
    await writeFile(file, 'three')
    await h.restore('b.xml', file, 1700000000000)
    assert.equal(await readFile(file, 'utf8'), 'one')
    const vs = await h.versions('b.xml')
    assert.equal(vs.length, 3)
    await assert.rejects(h.restore('b.xml', file, 123), /gone/)
    await assert.rejects(h.restore('b.xml', file, -1), /No such/)
    await h.move('b.xml', 'sub/c.xml')
    assert.equal((await h.versions('sub/c.xml')).length, 3)
    assert.equal((await h.versions('b.xml')).length, 0)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('build history: only the last 20 are kept', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'bh-'))
  try {
    const h = new m.BuildHistory(path.join(dir, 'hist'))
    const file = path.join(dir, 'b.xml')
    for (let i = 0; i < 25; i++) {
      await writeFile(file, `v${i}`)
      await h.snapshot('b.xml', file, 1700000000000 + i * 1000)
    }
    const files = await readdir(path.join(dir, 'hist', m.historySlug('b.xml')))
    assert.equal(files.length, m.BUILD_HISTORY_KEEP)
  } finally { await rm(dir, { recursive: true, force: true }) }
})
