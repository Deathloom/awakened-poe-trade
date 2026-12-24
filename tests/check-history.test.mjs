// Deathloom fork (100 ideas #1, #10): price check and trade search history.
import test from 'node:test'
import assert from 'node:assert/strict'

const h = await import('./.build/check-history.mjs')

test('price checks: name and rarity from the memo key, newest first, search', () => {
  const store = {
    'Tabula Rasa|Unique': { text: 'About 12 chaos', at: 3 },
    'Hypnotic Spiral#abc': { text: 'About 2 divine', at: 9 },
    'Chaos Orb|Currency': { text: 'About 1 chaos each', at: 5 }
  }
  const rows = h.checkRows(store)
  assert.deepEqual(rows.map(r => [r.name, r.rarity]), [['Hypnotic Spiral', 'Rare or magic'], ['Chaos Orb', 'Currency'], ['Tabula Rasa', 'Unique']])
  assert.deepEqual(h.checkRows(store, 'tabula').map(r => r.name), ['Tabula Rasa'])
  assert.deepEqual(h.checkRows(store, 'divine').map(r => r.name), ['Hypnotic Spiral'], 'the price text is searched too')
})

test('trade searches: GGG trade pages only, labelled from the query, newest first, 20 at most', () => {
  const q = encodeURIComponent(JSON.stringify({ query: { name: 'Tabula Rasa', type: 'Simple Robe' } }))
  const url = `https://www.pathofexile.com/trade/search/Keepers?q=${q}`
  assert.ok(h.isTradeSearchUrl(url))
  assert.ok(h.isTradeSearchUrl('https://www.pathofexile.com/trade2/exchange/poe2/Standard'))
  assert.ok(!h.isTradeSearchUrl('https://evil.example/trade/search/Keepers'))
  assert.ok(!h.isTradeSearchUrl('http://www.pathofexile.com/trade/search/Keepers'))
  assert.ok(!h.isTradeSearchUrl('https://www.pathofexile.com/forum'))
  assert.equal(h.tradeSearchLabel(url), 'Tabula Rasa Simple Robe')
  assert.equal(h.tradeSearchLabel(`https://www.pathofexile.com/trade/search/K?q=${encodeURIComponent(JSON.stringify({ query: { type: { option: 'Divine Orb' } } }))}`), 'Divine Orb')
  assert.equal(h.tradeSearchLabel('https://www.pathofexile.com/trade/exchange/K'), 'Bulk exchange search')
  let list = h.pushSearch([], url, 1)
  list = h.pushSearch(list, 'https://www.pathofexile.com/trade/exchange/K', 2)
  list = h.pushSearch(list, url, 3)
  assert.deepEqual(list.map(s => s.at), [3, 2], 'the same address once, newest first')
  assert.equal(h.pushSearch(list, 'https://evil.example/trade/search/x', 4).length, 2)
  assert.deepEqual(h.parseSearches(JSON.stringify([...list, { url: 'javascript:alert(1)', label: 'x' }])), list)
  let many = []
  for (let i = 0; i < 30; i++) many = h.pushSearch(many, `https://www.pathofexile.com/trade/search/K/${i}abcd`, i)
  assert.equal(many.length, h.MAX_SEARCHES)
})
