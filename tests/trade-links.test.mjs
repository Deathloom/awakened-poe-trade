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

// Deathloom fork (11 Dec 2026): each game's links go to its own trade site
test('tradeTypeSearchUrl: PoE1 -> /trade/search/<league>, PoE2 -> /trade2/search/poe2/<league>', async () => {
  const { tradeTypeSearchUrl } = await import('./.build/trade-links.mjs')
  const p1 = tradeTypeSearchUrl('poe1', 'Keepers', 'Vaal Grace')
  const p2 = tradeTypeSearchUrl('poe2', 'Rise of the Abyssal', 'Poisonburst Arrow')
  assert.ok(p1.startsWith('https://www.pathofexile.com/trade/search/Keepers?q='))
  assert.ok(p2.startsWith('https://www.pathofexile.com/trade2/search/poe2/Rise%20of%20the%20Abyssal?q='))
  assert.equal(JSON.parse(decodeURIComponent(p2.split('?q=')[1])).query.type, 'Poisonburst Arrow')
  assert.ok(tradeTypeSearchUrl('poe1', 'L', 'x', 'pathofexile.tw').startsWith('https://pathofexile.tw/trade/search/L'))
})

// Shared renderer code (src/web) must not hard-code PoE1's trade site, except in PoE1-only code
test('src/web: no PoE1-only trade URL outside trade-links.ts and PoE1-only code', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs')
  const { join, relative, dirname } = await import('node:path')
  const { fileURLToPath } = await import('node:url')
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'renderer', 'src', 'web')
  const allowed = new Set([
    'desktop/trade-links.ts', // builds both games' links
    'pob/gear-actions.ts', // tradeSiteUrl: PoE1 branch only (callers branch on the game first)
    'craft/TimelessExplorer.vue', // Timeless tab is PoE1 only (CraftBody switches PoE2 away)
    'market-search/market-api.ts' // branches on the game (trade2 for PoE2)
  ])
  // the PoE1 price check (PriceCheckWindow sends PoE2 items to Poe2Check -> src/poe2)
  const allowedDirs = ['price-check/']
  const bad = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) { walk(full); continue }
      if (!/\.(ts|vue)$/.test(name) || /\.test\./.test(name)) continue
      const rel = relative(root, full).replace(/\\/g, '/')
      if (allowed.has(rel) || allowedDirs.some(d => rel.startsWith(d))) continue
      if (/\/trade\/(search|exchange)\/\$\{/.test(readFileSync(full, 'utf8'))) bad.push(rel)
    }
  }
  walk(root)
  assert.deepEqual(bad, [], 'use tradeSitePages(game, league) / tradeTypeSearchUrl for these')
})
