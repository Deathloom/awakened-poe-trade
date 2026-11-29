// Deathloom fork (PoE2 parity P1): trade site links for both games.
import test from 'node:test'
import assert from 'node:assert/strict'

const { tradeSitePages, tradeSiteGame, isTradeSitePage, parseTradeLink } = await import('./.build/trade-links.mjs')

test('trade site pages: PoE1 /trade, PoE2 /trade2/…/poe2', () => {
  assert.deepEqual(tradeSitePages('poe1', 'Covens of Umbra'), {
    root: 'https://www.pathofexile.com/trade',
    search: 'https://www.pathofexile.com/trade/search/Covens%20of%20Umbra',
    exchange: 'https://www.pathofexile.com/trade/exchange/Covens%20of%20Umbra'
  })
  assert.deepEqual(tradeSitePages('poe2', 'Forbidden Rites'), {
    root: 'https://www.pathofexile.com/trade2',
    search: 'https://www.pathofexile.com/trade2/search/poe2/Forbidden%20Rites',
    exchange: 'https://www.pathofexile.com/trade2/exchange/poe2/Forbidden%20Rites'
  })
  assert.equal(tradeSitePages('poe2', 'a/b').search.endsWith('/poe2/a%2Fb'), true, 'league is one path part')
})

test('trade site game: by path, other hosts are not trade pages', () => {
  assert.equal(tradeSiteGame('https://www.pathofexile.com/trade/search/Standard/abc'), 'poe1')
  assert.equal(tradeSiteGame('https://www.pathofexile.com/trade'), 'poe1')
  assert.equal(tradeSiteGame('https://www.pathofexile.com/trade2/search/poe2/Standard'), 'poe2')
  assert.equal(tradeSiteGame('https://www.pathofexile.com/trade2'), 'poe2')
  assert.equal(tradeSiteGame('https://www.pathofexile.com/tradex'), undefined)
  assert.equal(tradeSiteGame('https://www.pathofexile.com/forum'), undefined)
  assert.equal(tradeSiteGame('https://evil.example/trade2'), undefined)
  assert.equal(tradeSiteGame('http://www.pathofexile.com/trade2'), undefined)
  assert.equal(isTradeSitePage('https://www.pathofexile.com/trade2/exchange/poe2/Standard'), true)
})

test('pasted trade links: PoE1 and PoE2, rebuilt from their parts', () => {
  const a = parseTradeLink('https://www.pathofexile.com/trade/search/Covens%20of%20Umbra/AbC123?x=1')
  assert.deepEqual(a, { url: 'https://www.pathofexile.com/trade/search/Covens%20of%20Umbra/AbC123', kind: 'search', league: 'Covens of Umbra', id: 'AbC123', game: 'poe1' })
  const b = parseTradeLink(' pathofexile.com/trade2/exchange/poe2/Forbidden%20Rites/Zx9Y ')
  assert.deepEqual(b, { url: 'https://www.pathofexile.com/trade2/exchange/poe2/Forbidden%20Rites/Zx9Y', kind: 'exchange', league: 'Forbidden Rites', id: 'Zx9Y', game: 'poe2' })
  assert.equal(parseTradeLink('https://www.pathofexile.com/trade2/search/Standard/abcd'), null, 'trade2 needs the poe2 part')
  assert.equal(parseTradeLink('https://www.pathofexile.com/trade/search/poe2/Standard/abcd'), null, 'PoE1 links have no poe2 part')
  assert.equal(parseTradeLink('https://evil.example/trade2/search/poe2/Standard/abcd'), null)
  assert.equal(parseTradeLink('https://www.pathofexile.com/trade2/search/poe2/a%2Fb/abcd'), null, 'no slash in a league')
})
