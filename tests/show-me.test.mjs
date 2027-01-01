// Deathloom fork (1 Jan 2027): "show me where" targets (renderer/src/web/learn/show-me.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { showMeTarget } = await import('./.build/show-me.mjs')

test('sub-tabs point at <view>-<sub>, tabs at <view>, the bell at nothing', () => {
  assert.equal(showMeTarget('mapping', 'farm'), 'mapping-farm')
  assert.equal(showMeTarget('trade'), 'trade')
  assert.equal(showMeTarget('trade', null), 'trade')
  assert.equal(showMeTarget('alerts'), null)
  assert.equal(showMeTarget(''), null)
})
