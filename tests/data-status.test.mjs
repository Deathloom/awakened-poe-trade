// Deathloom fork (100 ideas #86, #87, #90, #91, #93, #99): data files list, refresh now,
// repeated-warning squash, errors per feature, Client.txt size
import test from 'node:test'
import assert from 'node:assert/strict'
const D = await import('./.build/data-status.mjs')
const S = await import('./.build/log-stats.mjs')
const F = await import('./.build/data-files.mjs')

test('data files: registered, noted, refreshed at most every 5 minutes', async () => {
  D.resetDataStatus()
  let runs = 0
  D.registerData('Learn text (PoE1)', 'repo', async () => { runs++ })
  D.registerData('Atlas tree (GGG)', 'GGG')
  D.noteData('Learn text (PoE1)', { ok: true, version: 'rev 3' }, 1000)
  D.noteData('Learn text (PoE1)', { ok: false, error: 'HTTP 500' }, 2000)
  const [atlas, learn] = D.dataRows()
  assert.equal(atlas.name, 'Atlas tree (GGG)'); assert.equal(atlas.canRefresh, false)
  assert.deepEqual([learn.okAt, learn.checkedAt, learn.version, learn.error], [1000, 2000, 'rev 3', 'HTTP 500'])
  assert.equal(await D.refreshAll(10 * 60_000), true); assert.equal(runs, 1)
  assert.equal(await D.refreshAll(11 * 60_000), false, 'within 5 minutes'); assert.equal(runs, 1)
  assert.match(D.dataLines(), /Learn text \(PoE1\): rev 3, checked .*last error: HTTP 500/)
  D.noteData('Learn text (PoE1)', { ok: true }, 3000)
  assert.equal(D.dataRows()[1].error, undefined, 'a good check clears the error')
})

test('repeated warnings are written once with a count; info lines never squash', () => {
  const q = new S.LogSquash()
  assert.deepEqual(q.step('warn [x] down', 0), ['warn [x] down'])
  assert.deepEqual(q.step('warn [x] down', 1000), [])
  assert.deepEqual(q.step('warn [x] down', 2000), [])
  assert.deepEqual(q.step('info [y] ok', 3000), ['info [log] the line before repeated 2 more times', 'info [y] ok'])
  assert.deepEqual(q.step('info [y] ok', 3100), ['info [y] ok'])
  q.step('error [z] boom', 4000)
  assert.deepEqual(q.step('error [z] boom', 4000 + S.SQUASH_MS + 1), ['error [z] boom'], 'after a minute it is written again')
})

test('errors and warnings per feature, most errors first', () => {
  const c = new S.FeatureCounts()
  for (const m of ['warn [neversink] a', 'error [Learn] b', 'warn [Learn] c', 'info [Learn] d', 'error [Learn] e', 'plain']) c.add(m)
  assert.deepEqual(c.list(), [{ feature: 'Learn', errors: 2, warnings: 1 }, { feature: 'neversink', errors: 0, warnings: 1 }])
})

test('Client.txt size: fine under 1 GB, a trim tip above', () => {
  assert.deepEqual(S.clientLogSizeNote(50 * 1024 * 1024), { warn: false, detail: 'found (50 MB)' })
  const big = S.clientLogSizeNote(2.4 * 1024 ** 3)
  assert.ok(big.warn); assert.match(big.detail, /2\.4 GB/); assert.match(big.detail, /game closed/)
  assert.equal(S.clientLogSizeNote(undefined), null)
})

test('data file state for Troubleshooting', () => {
  const now = 10 * 3600_000
  assert.equal(F.rowState({ name: 'a', source: 's', canRefresh: true }, now).tone, 'idle')
  assert.equal(F.rowState({ name: 'a', source: 's', canRefresh: true, okAt: now - 120_000, checkedAt: now - 120_000 }, now).text, 'up to date, checked 2 min ago')
  const w = F.rowState({ name: 'a', source: 's', canRefresh: true, okAt: now - 7200_000, checkedAt: now - 60_000, error: 'HTTP 404' }, now)
  assert.equal(w.tone, 'warn'); assert.match(w.text, /HTTP 404/)
  assert.equal(F.ago(undefined, now), 'not yet this run')
  assert.equal(F.ago(now - 3 * 86400_000, now), '3 days ago')
})
