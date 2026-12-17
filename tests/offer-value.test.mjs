// Deathloom fork (ideas 11 and 12): whisper offers by value, and the fairness chip
import test from 'node:test'
import assert from 'node:assert/strict'
const o = await import('./.build/offer-value.mjs')

const RATES = { 'Divine Orb': 200, 'Exalted Orb': 10 }
const rateOf = (n) => RATES[n]
const t = (id, direction, price, at, item = 'Headhunter') => ({ id, at, direction, char: 'X' + id, item, price, league: 'L' })

test('offer value in the base currency', () => {
  assert.equal(o.offerValue('3 divine', 'Chaos Orb', rateOf), 600)
  assert.equal(o.offerValue('50 chaos', 'Chaos Orb', rateOf), 50)
  assert.equal(o.offerValue('2 exalted', 'Exalted Orb', rateOf), 2)
  assert.equal(o.offerValue('1 mirror', 'Chaos Orb', rateOf), undefined)
  assert.equal(o.offerValue('lots', 'Chaos Orb', rateOf), undefined)
})

test('incoming offers sorted by value, unknown and outgoing after', () => {
  const list = [t('a', 'from', '50 chaos', 3), t('b', 'from', '1 divine', 1), t('c', 'to', '1 divine', 5), t('d', 'from', '1 mirror', 4), t('e', 'from', '100 chaos', 2)]
  const value = (x) => o.offerValue(x.price, 'Chaos Orb', rateOf)
  assert.deepEqual(o.sortOffers(list, value).map(x => x.id), ['b', 'e', 'a', 'd', 'c'])
})

test('fairness against poe.ninja and your own sales', () => {
  const offer = t('a', 'from', '1 divine', 1)
  const ledger = [t('s1', 'from', '180 chaos', 0), t('s2', 'from', '220 chaos', 0)]
  const c = o.checkOffer(offer, 200, 250, ledger)
  assert.equal(c.market.fairness, 'below')
  assert.equal(o.fairnessText(c.market), '20% below poe.ninja')
  assert.equal(c.sold, 'you sold 2 for 200 chaos each')
  assert.equal(o.checkOffer(offer, 200, 200, []).market.fairness, 'fair')
  assert.equal(o.fairnessText(o.checkOffer(offer, 300, 200, []).market), '50% above poe.ninja')
  // bulk: "10 Chaos Orb" offers are per item
  assert.equal(o.checkOffer(t('b', 'from', '1 divine', 1, '10 Exalted Orb'), 200, 20, []).market.fairness, 'fair')
  assert.equal(o.checkOffer(offer, undefined, 200, []).market, undefined)
})

test('names to look the item up by', () => {
  assert.deepEqual(o.nameCandidates('Headhunter Leather Belt'), ['Headhunter Leather Belt', 'Headhunter Leather', 'Headhunter'])
  assert.deepEqual(o.nameCandidates('10 Chaos Orb'), ['Chaos Orb', 'Chaos'])
  assert.deepEqual(o.nameCandidates('Enlighten Support (level 4)'), ['Enlighten Support', 'Enlighten'])
})
