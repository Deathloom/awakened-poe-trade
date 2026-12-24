// Deathloom fork (22 Dec ideas, #41): start-up size budget (tools/check-bundle.mjs)
import test from 'node:test'
import assert from 'node:assert/strict'
const b = await import('./.build/check-bundle.mjs')

test('reads the entry, preloads and styles once each', () => {
  const html = '<script type="module" src="/assets/index-a.js"></script><link rel="modulepreload" href="/assets/vue-b.js"><link href="/assets/index-c.css" rel="stylesheet"><link rel="modulepreload" href="/assets/vue-b.js"><link rel="icon" href="/icon.png">'
  assert.deepEqual(b.eagerAssets(html), ['/assets/index-a.js', '/assets/vue-b.js', '/assets/index-c.css'])
})

test('budget: total against the limit, biggest files listed', () => {
  const r = b.checkBudget([{ file: 'a', bytes: 300 }, { file: 'b', bytes: 500 }], 1000)
  assert.equal(r.ok, true)
  assert.equal(r.total, 800)
  assert.equal(r.top[0].file, 'b')
  assert.equal(b.checkBudget([{ file: 'a', bytes: 1001 }], 1000).ok, false)
})
