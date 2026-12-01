// Deathloom fork (N18): recent alerts list.
import test from 'node:test'
import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
}

const m = await import('./.build/notice-log.mjs')

test('notice log: adds, skips repeats within a minute, keeps 100 and 7 days', () => {
  const T = 1_000_000_000
  let l = m.addNotice([], 'whisper', 'Trade: Tabula Rasa,\nfor 5 chaos', T)
  assert.deepEqual(l, [{ at: T, kind: 'whisper', text: 'Trade: Tabula Rasa, for 5 chaos' }])
  assert.equal(m.addNotice(l, 'whisper', 'Trade: Tabula Rasa, for 5 chaos', T + 30_000), null)
  assert.equal(m.addNotice(l, 'map', '   ', T), null)
  l = m.addNotice(l, 'whisper', 'Trade: Tabula Rasa, for 5 chaos', T + 61_000)
  assert.equal(l.length, 2)
  let big = []
  for (let i = 0; i < 120; i++) big = m.addNotice(big, 'map', `m${i}`, T + i)
  assert.equal(big.length, m.MAX_NOTICES)
  assert.equal(big[0].text, 'm20')
  const later = m.addNotice(l, 'board', 'x', T + m.NOTICE_KEEP_MS + 70_000)
  assert.deepEqual(later.map(n => n.text), ['x'])
})

test('notice log: storage round trip, bad entries dropped', () => {
  const now = Date.now()
  m.logNotice('priceAlert', 'Price alert: Divine Orb is above 200 chaos', now)
  m.logNotice('health', null, now)
  assert.equal(m.loadNotices(now).length, 1)
  store.set(m.NOTICE_LOG_KEY, JSON.stringify([{ at: now, kind: 'evil', text: 'x' }, { at: 'x' }, null, { at: now, kind: 'map', text: 'ok' }]))
  assert.deepEqual(m.loadNotices(now).map(n => n.text), ['ok'])
  m.clearNotices()
  assert.deepEqual(m.loadNotices(now), [])
  assert.deepEqual(m.parseNotices('nope'), [])
})
