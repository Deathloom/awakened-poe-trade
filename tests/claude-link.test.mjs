// Deathloom fork (backlog W17): Copy for Claude text
import test from 'node:test'
import assert from 'node:assert/strict'
const cl = await import('./.build/claude-link.mjs')

const item = 'Item Class: Rings\r\nRarity: Rare\r\nDoom Loop\r\nRuby Ring\r\n--------\r\n+25% to Fire Resistance\u0007'
const check = (name, extra = {}) => ({ name, itemText: item, trade: null, link: null, at: 1, ...extra })

test('cleanItemText: newlines, control characters, cap', () => {
  assert.equal(cl.cleanItemText(item), 'Item Class: Rings\nRarity: Rare\nDoom Loop\nRuby Ring\n--------\n+25% to Fire Resistance')
  const long = cl.cleanItemText('x'.repeat(5000))
  assert.ok(long.endsWith('[cut]'))
  assert.ok(long.length < 3100)
})

test('cleanLink: trade site only, not too long', () => {
  assert.equal(cl.cleanLink('https://www.pathofexile.com/trade/search/Keepers/abc'), 'https://www.pathofexile.com/trade/search/Keepers/abc')
  assert.equal(cl.cleanLink('https://www.pathofexile.com/trade2/search/poe2/Standard/x'), 'https://www.pathofexile.com/trade2/search/poe2/Standard/x')
  assert.equal(cl.cleanLink('https://ru.pathofexile.com/trade/exchange/Standard/x'), 'https://ru.pathofexile.com/trade/exchange/Standard/x')
  assert.equal(cl.cleanLink('https://evil.example/trade/search/x'), null)
  assert.equal(cl.cleanLink('https://www.pathofexile.com/my-account'), null)
  assert.equal(cl.cleanLink('https://www.pathofexile.com/trade/search/S?q=' + 'a'.repeat(2000)), null)
  assert.equal(cl.cleanLink(null), null)
})

test('tradeLine and recent list', () => {
  assert.equal(cl.tradeLine(null), null)
  assert.equal(cl.tradeLine({ matched: 3 }), '3 listings match')
  assert.match(cl.tradeLine({ matched: 10000, inexact: true, low: '1c', mid: '2c', high: '3c', liquidity: 'Few listings' }), /^10000\+ listings match; cheapest 1c, middle 2c, dearest 3c .*; Few listings$/)
  let r = []
  for (let i = 0; i < 7; i++) r = cl.pushRecent(r, check('Item ' + i))
  assert.equal(r.length, cl.MAX_RECENT)
  assert.equal(r[0].name, 'Item 6')
  r = cl.pushRecent(r, check('Item 4'))
  assert.deepEqual(r.map(c => c.name), ['Item 4', 'Item 6', 'Item 5', 'Item 3', 'Item 2'])
})

test('claudeText: item, trade, link, earlier checks only when asked', () => {
  const current = check('Doom Loop', { trade: { matched: 3, low: '40c', mid: '55c', high: '1.2 div', liquidity: 'Thin market, slow sell' }, link: 'https://www.pathofexile.com/trade/search/Keepers/abc' })
  const recent = [current, check('Tabula Rasa', { itemText: 'Tabula', trade: { matched: 120, mid: '12c' } })]
  const text = cl.claudeText({ game: 'poe1', league: 'Keepers', current, recent, includeRecent: false })
  assert.match(text, /^Path of Exile item check, copied from Orbhoarder \(league Keepers\)\./)
  assert.match(text, /"""\nItem Class: Rings\n[\s\S]*Fire Resistance\n"""/)
  assert.match(text, /Trade site: 3 listings match; cheapest 40c, middle 55c, dearest 1\.2 div .*; Thin market, slow sell\./)
  assert.match(text, /Trade search: https:\/\/www\.pathofexile\.com\/trade\/search\/Keepers\/abc/)
  assert.doesNotMatch(text, /earlier checks/)
  const withRecent = cl.claudeText({ game: 'poe2', league: undefined, current, recent, includeRecent: true })
  assert.match(withRecent, /^Path of Exile 2 item check, copied from Orbhoarder\./)
  assert.match(withRecent, /My earlier checks this session:\n- Tabula Rasa: 120 listings match$/)
  assert.ok(!withRecent.includes('- Doom Loop'))
})

test('itemName', () => {
  assert.equal(cl.itemName(item), 'Doom Loop Ruby Ring')
  assert.equal(cl.itemName('Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 3/20'), 'Divine Orb')
  assert.equal(cl.itemName(''), 'Item')
})
