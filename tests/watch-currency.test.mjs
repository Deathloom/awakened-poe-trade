// Deathloom fork (1 Jan 2027): watch list prices in divines (renderer/src/web/market-history/watch-currency.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { watchPrice, parseWatchCurrency, nextWatchCurrency, watchCurrencyLabel } = await import('./.build/watch-currency.mjs')

test('automatic: divines from 1 divine up, the small unit below; the other unit on hover', () => {
  const omen = watchPrice(8100, 1930, 'auto', 'ex')
  assert.equal(omen.text, '4.2 div')
  assert.match(omen.title, /^8,100 ex \(1 div = 1,930 ex\)$/)
  const cheap = watchPrice(12.34, 1930, 'auto', 'ex')
  assert.equal(cheap.text, '12.3 ex')
  assert.match(cheap.title, /div/)
})

test('always divines, always exalted or chaos, or both side by side', () => {
  assert.equal(watchPrice(50, 200, 'div', 'c').text, '0.25 div')
  assert.equal(watchPrice(8100, 1930, 'core', 'ex').text, '8,100 ex')
  assert.equal(watchPrice(8100, 1930, 'both', 'ex').text, '4.2 div · 8,100 ex')
  // no divine price yet: the small unit only
  assert.equal(watchPrice(8100, null, 'div', 'ex').text, '8,100 ex')
})

test('setting: reads junk as automatic, steps through all four, labels', () => {
  assert.equal(parseWatchCurrency('nope'), 'auto')
  assert.equal(parseWatchCurrency('both'), 'both')
  assert.deepEqual(['auto', 'div', 'core', 'both'].map(nextWatchCurrency), ['div', 'core', 'both', 'auto'])
  assert.equal(watchCurrencyLabel('core', 'exalted'), 'Exalted')
  assert.equal(watchCurrencyLabel('core', 'chaos'), 'Chaos')
})
