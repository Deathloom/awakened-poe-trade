// Deathloom fork (backlog #44): settings copies before each update.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const m = await import('./.build/snapshots.mjs')
const DAY = 86400000
const T = new Date(2026, 11, 11, 9, 30, 5).getTime()
const dir = () => mkdtempSync(join(tmpdir(), 'snap-'))

test('names: version checked, local time stamp', () => {
  assert.equal(m.snapshotName('1.0.110', T), 'before-1.0.110-20261211-093005.json')
  assert.equal(m.snapshotName('1.0.109-beta.7', T), 'before-1.0.109-beta.7-20261211-093005.json')
  assert.equal(m.snapshotName('../evil', T), null)
  assert.equal(m.snapshotName('1.0', T), null)
})

test('save, list newest first, keep 3, one per version', async () => {
  const d = dir()
  for (let i = 0; i < 5; i++) {
    const r = await m.saveSnapshot(d, `1.0.${100 + i}`, '{"a":1}', T + i * DAY)
    assert.equal(r.ok, true)
    assert.ok(r.name)
  }
  const again = await m.saveSnapshot(d, '1.0.104', '{"a":2}', T + 9 * DAY)
  assert.deepEqual(again, { ok: true })
  const list = await m.listSnapshots(d)
  assert.deepEqual(list.map(s => s.version), ['1.0.104', '1.0.103', '1.0.102'])
  assert.equal(list[0].at, T + 4 * DAY)
  assert.equal(readdirSync(d).length, 3)
})

test('rejects bad text and other files', async () => {
  const d = dir()
  assert.equal((await m.saveSnapshot(d, '1.0.1', 'not json', T)).ok, false)
  assert.equal((await m.saveSnapshot(d, '1.0.1', 'x'.repeat(m.SNAPSHOT_MAX_BYTES + 1), T)).ok, false)
  writeFileSync(join(d, 'other.json'), '{}')
  assert.deepEqual(await m.listSnapshots(d), [])
  assert.deepEqual(await m.listSnapshots(join(d, 'missing')), [])
})

test('read only by listed name', async () => {
  const d = dir()
  const { name } = await m.saveSnapshot(d, '1.0.5', '{"kind":"x"}', T)
  assert.deepEqual(await m.readSnapshot(d, name), { ok: true, text: '{"kind":"x"}' })
  assert.equal((await m.readSnapshot(d, '../' + name)).ok, false)
  assert.equal((await m.readSnapshot(d, 'other.json')).ok, false)
  assert.equal((await m.readSnapshot(d, 'before-1.0.6-20261211-093005.json')).ok, false)
})
