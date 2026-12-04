// Deathloom fork (item icons, 4 Dec 2026): icon URL guard + name lookup for ItemIcon.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/item-icon.mjs')

const CDN = 'https://web.poecdn.com/gen/image/abc/1/CurrencyModValues.png'

test('only https web.poecdn.com icons pass', () => {
  assert.equal(m.safeIconUrl(CDN), CDN)
  for (const bad of [
    'http://web.poecdn.com/x.png', 'https://evil.com/x.png', 'https://web.poecdn.com.evil.com/x.png',
    'https://user:pw@web.poecdn.com/x.png', 'https://web.poecdn.com:444/x.png', 'data:image/png;base64,AAAA',
    'file:///C:/x.png', '/images/exa.png', '%NOT_FOUND%', '', null, undefined, 42
  ]) assert.equal(m.safeIconUrl(bad), undefined, String(bad))
})

test('lookup names are cleaned', () => {
  assert.equal(m.iconLookupName('3x Chaos Orb'), 'Chaos Orb')
  assert.equal(m.iconLookupName('Divine Orb ×2'), 'Divine Orb')
  assert.equal(m.iconLookupName('Mageblood (Heavy Belt)'), 'Mageblood')
})

const DB = {
  'ITEM::Divine Orb': [{ icon: CDN }],
  'UNIQUE::Mageblood': [{ icon: '%NOT_FOUND%' }, { icon: 'https://web.poecdn.com/m.png' }],
  'DIVINATION_CARD::The Doctor': [{ icon: 'https://web.poecdn.com/card.png' }],
  'ITEM::Bad': [{ icon: 'https://evil.com/x.png' }]
}
const find = (ns, name) => DB[`${ns}::${name}`]

test('findIcon tries namespaces and skips unsafe icons', () => {
  assert.equal(m.findIcon('Divine Orb', [find]), CDN)
  assert.equal(m.findIcon('Mageblood', [find], 'UNIQUE'), 'https://web.poecdn.com/m.png')
  assert.equal(m.findIcon('The Doctor', [find]), 'https://web.poecdn.com/card.png')
  assert.equal(m.findIcon('Bad', [find]), undefined)
  assert.equal(m.findIcon('Nope', [find]), undefined)
  assert.equal(m.findIcon('Divine Orb', [() => { throw new Error('x') }, find]), CDN)
})

test('whisper text tries shorter names', () => {
  const names = m.whisperNames('Mageblood Heavy Belt')
  assert.ok(names.includes('Mageblood'))
  assert.equal(names[0], 'Mageblood Heavy Belt')
  assert.ok(m.whisperNames('level 21 20% Arc').includes('Arc'))
  assert.ok(m.whisperNames('Hubris Circlet').includes('Hubris Circlet'))
})

test('currency words map to items', () => {
  assert.equal(m.currencyItemName('divine'), 'Divine Orb')
  assert.equal(m.currencyItemName('chaos'), 'Chaos Orb')
  assert.equal(m.currencyItemName('exalted'), 'Exalted Orb')
  assert.equal(m.currencyItemName('nonsense'), undefined)
  assert.equal(m.asIconNs('UNIQUE'), 'UNIQUE')
  assert.equal(m.asIconNs('AREA'), undefined)
})
