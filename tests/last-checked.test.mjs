// Deathloom fork (22 Dec ideas, #3): last time you checked (last-checked.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const l = await import('./.build/last-checked.mjs')

const rare = (extra = '') => ({ rarity: 'Rare', info: { refName: 'Vaal Regalia' }, rawText: `Rarity: Rare\nDoom Shell\nVaal Regalia\n--------\n+90 to maximum Life${extra}` })

test('keys: uniques by name, rares by their own text (note line ignored)', () => {
  assert.equal(l.itemMemoKey({ rarity: 'Unique', info: { refName: 'Headhunter' }, rawText: 'x' }), 'Headhunter|Unique')
  const a = l.itemMemoKey(rare())
  assert.equal(a, l.itemMemoKey(rare('\n--------\nNote: ~price 5 chaos')))
  assert.notEqual(a, l.itemMemoKey(rare('\n+40 to Strength')))
  assert.equal(l.itemMemoKey({ rarity: 'Unique', info: { refName: 'X' }, rawText: 'VIRTUAL_ITEM' }), null)
  assert.equal(l.itemMemoKey({ rawText: 'x' }), null)
})

test('earlier: only a check from 10 minutes ago or more counts', () => {
  const s = l.remember({}, 'k', 'About 5 chaos', 1000)
  assert.equal(l.earlier(s, 'k', 1000 + 60_000), null)
  assert.deepEqual(l.earlier(s, 'k', 1000 + l.SAME_CHECK_MS), { text: 'About 5 chaos', at: 1000 })
  assert.equal(l.earlier(s, 'other', 1e12), null)
})

test('store keeps the newest 300 and drops junk', () => {
  let s = {}
  for (let i = 0; i < 310; i++) s = l.remember(s, `k${i}`, 't', i)
  assert.equal(Object.keys(s).length, 300)
  assert.ok(!('k0' in s) && 'k309' in s)
  assert.deepEqual(l.readStore('{"a":{"text":"x","at":1},"b":{"text":5},"c":null}'), { a: { text: 'x', at: 1 } })
  assert.deepEqual(l.readStore('not json'), {})
  assert.deepEqual(l.readStore('[1]'), {})
})

test('ago reads like a person would say it', () => {
  const now = 10 * 86400_000
  assert.equal(l.ago(now - 5 * 60_000, now), '5 min ago')
  assert.equal(l.ago(now - 3 * 3600_000, now), '3 h ago')
  assert.equal(l.ago(now - 30 * 3600_000, now), '30 h ago')
  assert.equal(l.ago(now - 3 * 86400_000, now), '3 days ago')
})

test('a price shown while listings still arrive is not remembered (L1)', () => {
  assert.equal(l.shouldRemember('Mirror#x', 'About 5 chaos', true, ''), false, 'partial')
  assert.equal(l.shouldRemember('Mirror#x', 'About 5 chaos', false, ''), true)
  assert.equal(l.shouldRemember('Mirror#x', 'About 5 chaos', false, 'Mirror#x'), false, 'once per item')
  assert.equal(l.shouldRemember(null, 'About 5 chaos', false, ''), false)
  assert.equal(l.shouldRemember('Mirror#x', undefined, false, ''), false)
})
