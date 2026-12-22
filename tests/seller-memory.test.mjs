// Deathloom fork (22 Dec ideas, #5): quiet seller memory (seller-memory.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const s = await import('./.build/seller-memory.mjs')
const M = 60_000

test('an ask with no answer turns quiet after 15 minutes; any whisper back clears it', () => {
  const st = s.applyWhispers({}, [{ kind: 'ask', char: 'Seller', item: 'Headhunter', at: 0 }])
  assert.equal(s.quietSeller(st, 'Seller', 10 * M), null)
  assert.equal(s.quietSeller(st, 'Seller', 16 * M).item, 'Headhunter')
  const answered = s.applyWhispers(st, [{ kind: 'reply', char: 'Seller', at: 5 * M }])
  assert.equal(s.quietSeller(answered, 'Seller', 60 * M), null)
  // a reply from someone you never asked changes nothing
  assert.equal(s.applyWhispers(st, [{ kind: 'reply', char: 'Other', at: 1 }]), null)
  // asking again starts over
  const again = s.applyWhispers(answered, [{ kind: 'ask', char: 'Seller', item: 'Mageblood', at: 100 * M }])
  assert.equal(s.quietSeller(again, 'Seller', 120 * M).item, 'Mageblood')
})

test('quiet marks fade after a week; junk and unsafe names ignored', () => {
  const st = s.applyWhispers({}, [{ kind: 'ask', char: 'X', item: '', at: 0 }])
  assert.equal(s.quietSeller(st, 'X', 8 * 24 * 60 * M), null)
  assert.equal(s.quietSeller(st, undefined, 20 * M), null)
  assert.equal(s.applyWhispers({}, [{ kind: 'ask', char: '__proto__', item: '', at: 0 }]), null)
  assert.deepEqual(s.parseSellers('{"A":{"askedAt":1,"item":"x","answered":true},"B":{"askedAt":"no"},"C":null}'), { A: { askedAt: 1, item: 'x', answered: true } })
  assert.match(s.quietTitle({ askedAt: 0, item: 'Tabula Rasa', answered: false }), /^Didn't answer your whisper about Tabula Rasa on /)
})

test('keeps the newest 300 sellers', () => {
  const events = Array.from({ length: 305 }, (_, i) => ({ kind: 'ask', char: `P${i}`, item: '', at: i }))
  const st = s.applyWhispers({}, events)
  assert.equal(Object.keys(st).length, 300)
  assert.ok(!('P0' in st) && 'P304' in st)
})

test('100 ideas #7: no answer to a buy whisper after 2 minutes', () => {
  const t = { direction: 'to', at: 0, char: 'Seller' }
  assert.equal(s.waitHint(t, 60_000, {}), null, 'not yet')
  assert.equal(s.waitHint(t, 3 * 60_000 + 5, {}), 'No answer for 3 min: try the next seller')
  assert.equal(s.waitHint(t, 3 * 60_000, { Seller: { askedAt: 0, item: 'x', answered: true } }), null, 'they answered')
  assert.equal(s.waitHint({ ...t, direction: 'from' }, 9e6, {}), null, 'only your own buy whispers')
  assert.equal(s.waitHint({ ...t, done: true }, 9e6, {}), null)
})
