// Deathloom fork (N11): "You need this" flag in price check.
import test from 'node:test'
import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
}

const m = await import('./.build/shopping-flag.mjs')

test('shopping flag: exact names from the Shopping list, then the buy list', () => {
  const shop = ['Tabula Rasa', 'Arc of Surging', "Ralakesh's Impatience"]
  const buy = ['Divine Orb']
  assert.deepEqual(m.matchShopping(['tabula rasa'], shop, buy), { list: 'shopping', name: 'Tabula Rasa' })
  assert.deepEqual(m.matchShopping(['Ralakesh’s Impatience'.replace('’', "'")], shop, buy), { list: 'shopping', name: "Ralakesh's Impatience" })
  assert.equal(m.matchShopping(['Arc'], shop, buy), null)
  assert.deepEqual(m.matchShopping(['Divine Orb'], shop, buy), { list: 'buy', name: 'Divine Orb' })
  assert.equal(m.matchShopping([''], shop, buy), null)
})

test('shopping flag: reads both lists from storage (PoE1 keys)', () => {
  store.set('deathloom.board-wants.v1', JSON.stringify({ names: ['Headhunter'] }))
  store.set('deathloom.buy-list.v1', JSON.stringify([{ ns: 'ITEM', name: 'Mirror of Kalandra', label: 'Mirror', qty: 1 }, { bad: 1 }]))
  assert.equal(m.shoppingFlagFor(['Headhunter'])?.list, 'shopping')
  assert.equal(m.shoppingFlagFor(['Mirror of Kalandra'])?.list, 'buy')
  assert.equal(m.shoppingFlagFor(['Kaom\'s Heart']), null)
  assert.equal(m.shoppingFlagFor([undefined]), null)
  assert.deepEqual(m.buyListNames('not json'), [])
})
