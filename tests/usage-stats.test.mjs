// Deathloom fork (backlog #43): local tab-use counts.
import test from 'node:test'
import assert from 'node:assert/strict'

const u = await import('./.build/usage-stats.mjs')
const TABS = [
  { key: 'market', label: 'Market', subs: [{ id: 'watched', label: 'Watched' }, { id: 'bulk', label: 'Bulk sell' }] },
  { key: 'build', label: 'Build', subs: [] },
  { key: 'settings', label: 'Settings', subs: [] },
  { key: 'craft', label: 'Craft', subs: [{ id: 'divine', label: 'Divine re-roll' }] }
]

test('counts tabs and sub-tabs per game', () => {
  let s = u.emptyStats(1000)
  s = u.recordOpen(s, 'poe1', 'market', undefined, 2000)
  s = u.recordOpen(s, 'poe1', 'market', 'watched', 2000)
  s = u.recordOpen(s, 'poe1', 'market', undefined, 3000)
  s = u.recordOpen(s, 'poe2', 'build', undefined, 4000)
  assert.equal(s.counts['poe1:market'], 2)
  assert.equal(s.counts['poe1:market/watched'], 1)
  assert.equal(s.last['poe1:market'], 3000)
  assert.equal(s.counts['poe2:build'], 1)
  assert.equal(s.since, 1000)
})

test('summary: most opened first, never-opened listed, per game', () => {
  let s = u.emptyStats(0)
  for (let i = 0; i < 3; i++) s = u.recordOpen(s, 'poe1', 'build', undefined, 10)
  s = u.recordOpen(s, 'poe1', 'market', undefined, 10)
  s = u.recordOpen(s, 'poe1', 'market', 'bulk', 10)
  const r = u.summarize(s, 'poe1', TABS)
  assert.deepEqual(r.rows.map(x => x.key), ['build', 'market', 'settings', 'craft'])
  assert.equal(r.total, 4)
  assert.deepEqual(r.never, ['Market → Watched', 'Settings', 'Craft'])
  assert.equal(r.rows[1].subs[0].key, 'bulk')
  assert.equal(u.summarize(s, 'poe2', TABS).total, 0)
  const text = u.usageText(r, 'poe1', 86400000 * 3)
  assert.match(text, /PoE1, last 3 days, 4 opens/)
  assert.match(text, /- Market: 1 \(Bulk sell 1\)/)
  assert.match(text, /Never opened: Market → Watched, Settings, Craft/)
})

test('bad or hostile stored data is dropped', () => {
  assert.deepEqual(u.parseStats('nope', 5).counts, {})
  assert.deepEqual(u.parseStats(null, 5), u.emptyStats(5))
  const raw = JSON.stringify({ since: 7, counts: { 'poe1:market': 3, __proto__x: 1, 'poe3:x': 1, 'poe1:Bad Key': 2, 'poe1:build': -1, 'poe1:craft': 'x' }, last: { 'poe1:market': 9 } })
  const s = u.parseStats(raw, 5)
  assert.deepEqual(s.counts, { 'poe1:market': 3 })
  assert.equal(s.last['poe1:market'], 9)
  assert.equal(s.since, 7)
  const p = u.parseStats('{"counts":{"__proto__":{"polluted":1}}}', 5)
  assert.equal(({}).polluted, undefined)
  assert.deepEqual(p.counts, {})
  // an odd key never gets stored
  assert.equal(u.recordOpen(u.emptyStats(0), 'poe1', '../x', undefined, 1).counts['poe1:../x'], undefined)
})

test('store is capped', () => {
  let s = u.emptyStats(0)
  for (let i = 0; i < 450; i++) s = u.recordOpen(s, 'poe1', `t${i}`, undefined, 1)
  assert.equal(Object.keys(s.counts).length, 400)
  s = u.recordOpen(s, 'poe1', 't0', undefined, 2)
  assert.equal(s.counts['poe1:t0'], 2)
})

test('ago text', () => {
  assert.equal(u.agoText(null, 0), 'never')
  assert.equal(u.agoText(0, 30000), 'just now')
  assert.equal(u.agoText(0, 3600000 * 5), '5 h ago')
  assert.equal(u.agoText(0, 86400000 * 4), '4 d ago')
})

// 22 Dec ideas #37: panel thumbs
test('panel votes: cast, change, take back; junk dropped; named lists', () => {
  let v = u.castVote({}, 'session', 1)
  assert.deepEqual(v, { session: 1 })
  v = u.castVote(v, 'session', -1)
  assert.deepEqual(v, { session: -1 })
  v = u.castVote(v, 'session', -1)
  assert.deepEqual(v, {})
  assert.deepEqual(u.castVote({}, 'Bad Id!', 1), {})
  assert.deepEqual(u.parseVotes('{"farm":1,"split":-1,"x":2,"BAD":1}'), { farm: 1, split: -1 })
  assert.deepEqual(u.voteLists({ farm: 1, split: -1, guide: 1 }, id => ({ farm: 'Farming', guide: 'Levelling guide' })[id]), { liked: ['Farming', 'Levelling guide'], disliked: ['split'] })
})

test('guide thumbs (I7): every bundled guide id can take a vote; same thumb again takes it back', async () => {
  const { readFileSync } = await import('node:fs')
  assert.equal(u.GUIDE_VOTES_KEY, 'orbhoarder-local.guide-votes.v1')
  for (const game of ['poe1', 'poe2']) {
    const guides = JSON.parse(readFileSync(new URL(`../renderer/public/data/learn/learn-${game}.json`, import.meta.url), 'utf8')).guides
    for (const g of guides) assert.deepEqual(u.castVote({}, g.id, 1), { [g.id]: 1 }, `${game} ${g.id}`)
  }
  assert.deepEqual(u.castVote({ covens: 1 }, 'covens', 1), {})
})
