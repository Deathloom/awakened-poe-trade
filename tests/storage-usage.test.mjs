import { test } from 'node:test'
import assert from 'node:assert/strict'
import { storageUse, storageLabel, fmtBytes, STORAGE_LIMIT_BYTES } from './.build/storage-usage.mjs'

test('saved data: totals, biggest first, warning near the limit (idea 40)', () => {
  const u = storageUse([['a', 'x'.repeat(10)], ['bb', 'y'.repeat(100)], ['c', '']], 2)
  assert.equal(u.total, (1 + 10 + 2 + 100 + 1) * 2)
  assert.deepEqual(u.top.map(t => t.key), ['bb', 'a'])
  assert.equal(u.warn, false)
  const big = storageUse([['k', 'z'.repeat(Math.ceil(STORAGE_LIMIT_BYTES * 0.85 / 2))]])
  assert.equal(big.warn, true)
})

test('saved data: plain labels and sizes', () => {
  assert.equal(storageLabel('deathloom.farming.runs.v1.poe2'), 'farming runs (PoE2)')
  assert.equal(storageLabel('deathloom.ledger'), 'ledger')
  assert.equal(fmtBytes(512), '512 B')
  assert.equal(fmtBytes(2048), '2 kB')
  assert.equal(fmtBytes(3 * 1024 * 1024), '3.0 MB')
})
