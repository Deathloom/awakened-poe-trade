// Deathloom fork (PoE2 parity P1): Client.txt lines from PoE2.
import test from 'node:test'
import assert from 'node:assert/strict'

const { parseLogLine } = await import('./.build/game-log.mjs')

test('Client.txt in PoE2 (P1): scene lines are zone changes, PoE1 unchanged', () => {
  const pre = '2026/11/28 21:00:00 123456 cff945b9 [INFO Client 1234] '
  assert.deepEqual(parseLogLine(pre + '[SCENE] Set Source [Clearfell Encampment]', 'en', 'poe2'), { type: 'zone', name: 'Clearfell Encampment' })
  assert.equal(parseLogLine(pre + '[SCENE] Set Source [(null)]', 'en', 'poe2'), null)
  assert.deepEqual(parseLogLine(pre + ': You have entered The Ziggurat Refuge.', 'en', 'poe2'), { type: 'zone', name: 'The Ziggurat Refuge' })
  assert.deepEqual(parseLogLine(pre + 'Generating level 65 area "MapBluff" with seed 42', 'en', 'poe2'), { type: 'area', level: 65, code: 'MapBluff', seed: '42' })
  assert.deepEqual(parseLogLine(pre + ': Trade accepted.', 'en', 'poe2'), { type: 'tradeResult', accepted: true })
})
