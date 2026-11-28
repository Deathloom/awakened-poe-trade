// Deathloom fork (PoE2 parity P1): trade site links for both games.
import test from 'node:test'
import assert from 'node:assert/strict'

const { tradeSitePages, tradeSiteGame, isTradeSitePage } = await import('./.build/trade-links.mjs')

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
