// Deathloom fork (1 Jan 2027, 3 Dec #15): the mini bar (renderer/src/web/mini-bar/mini-bar.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { lastCheck, ratioText, clip } = await import('./.build/mini-bar.mjs')

test('the newest price check, named like Market → Checked', () => {
  const store = {
    'Chaos Orb|Currency': { text: '1 c', at: 10 },
    'Rare Helmet#abc123': { text: '≈ 40 c', at: 30 },
    'Tabula Rasa|Unique': { text: '≈ 12 c', at: 20 },
    junk: { text: 5, at: 99 }
  }
  assert.deepEqual(lastCheck(store), { name: 'Rare Helmet', text: '≈ 40 c', at: 30 })
  assert.equal(lastCheck({}), null)
})

test('ratio and one-line text', () => {
  assert.equal(ratioText(1930.4, 'ex'), '1 div = 1,930 ex')
  assert.equal(ratioText(undefined, 'c'), null)
  assert.equal(clip('  a   very long   name ', 8), 'a very …')
  assert.equal(clip('short', 8), 'short')
})
