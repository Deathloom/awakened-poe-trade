// Deathloom fork (W14): saved trade searches.
import test from 'node:test'
import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
}
const m = await import('./.build/trade-saved.mjs')

test('saved trade searches: only search / exchange links, rebuilt, newest first', () => {
  let l = m.addSavedTrade([], '  Life rings ', 'https://www.pathofexile.com/trade/search/Standard/AbC123?x=1', 5)
  assert.deepEqual(l, [{ name: 'Life rings', url: 'https://www.pathofexile.com/trade/search/Standard/AbC123', league: 'Standard', at: 5 }])
  assert.equal(m.addSavedTrade(l, 'x', 'https://www.pathofexile.com/trade/search/Standard'), null)
  assert.equal(m.addSavedTrade(l, 'x', 'https://evil.example/trade/search/Standard/AbC123'), null)
  l = m.addSavedTrade(l, '', 'https://www.pathofexile.com/trade2/exchange/poe2/Standard/Zx9Y', 6)
  assert.equal(l[0].name, 'Exchange Zx9Y')
  l = m.addSavedTrade(l, 'Renamed', 'https://www.pathofexile.com/trade/search/Standard/AbC123', 7)
  assert.deepEqual(l.map(s => s.name), ['Renamed', 'Exchange Zx9Y'])
  m.storeSavedTrades(l)
  assert.equal(m.loadSavedTrades().length, 2)
  assert.deepEqual(m.readSavedTrades(JSON.stringify([{ name: 'bad', url: 'javascript:alert(1)' }, null, 'x'])), [])
})
