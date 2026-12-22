// Deathloom fork (22 Dec ideas, #50): upstream radar (tools/upstream-radar.mjs)
import test from 'node:test'
import assert from 'node:assert/strict'
const r = await import('./.build/upstream-radar.mjs')

test('fixes first, merges left out, junk ignored', () => {
  const c = (sha, msg, date = '2026-12-20T10:00:00Z') => ({ sha, commit: { message: msg, author: { date } } })
  const lines = r.radarLines([c('aaaaaaa1', 'Update readme'), c('bbbbbbb2', 'Fix parser for new ring mods\n\nlong body'), c('ccccccc3', 'Merge pull request #1 from x/y'), null, {}])
  assert.deepEqual(lines, ['* bbbbbbb 2026-12-20 Fix parser for new ring mods', '  aaaaaaa 2026-12-20 Update readme'])
  assert.deepEqual(r.radarLines('nope'), [])
})
