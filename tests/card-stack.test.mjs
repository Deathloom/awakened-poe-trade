// Deathloom fork (17 Dec 2026, ideas 29 and 33): cards over the game line up, own text size
import test from 'node:test'
import assert from 'node:assert/strict'
const c = await import('./.build/card-stack.mjs')

test('cards in one corner line up in the order they opened', () => {
  const off = c.stackOffsets([
    { id: 2, key: 'tr:98:18', openedAt: 200, height: 120 },
    { id: 1, key: 'tr:98:18', openedAt: 100, height: 80 },
    { id: 3, key: 'tr:98:18', openedAt: 300, height: 50 }
  ], 6)
  assert.deepEqual(off, { 1: 0, 2: 86, 3: 212 })
})

test('cards in other corners are left where they are', () => {
  const off = c.stackOffsets([
    { id: 1, key: 'tr:98:18', openedAt: 1, height: 80 },
    { id: 2, key: 'tc:50:12', openedAt: 2, height: 80 }
  ])
  assert.deepEqual(off, { 1: 0, 2: 0 })
})

test('same corner means the same anchor, rounded to whole percent', () => {
  assert.equal(c.anchorKey({ pos: 'tr', x: 98.2, y: 17.6 }), c.anchorKey({ pos: 'tr', x: 97.8, y: 18.4 }))
  assert.notEqual(c.anchorKey({ pos: 'tr', x: 98, y: 18 }), c.anchorKey({ pos: 'tl', x: 98, y: 18 }))
  assert.equal(c.stackSign('br'), -1)
  assert.equal(c.stackSign('tr'), 1)
})

test('card text size: same as the app when unset or out of range', () => {
  assert.equal(c.cardScale(0, 16), 1)
  assert.equal(c.cardScale(99, 16), 1)
  assert.equal(c.cardScale(20, 16), 1.25)
  assert.equal(c.cardScale(12, 16), 0.75)
})

test('idea 30: card see-through is 30–100 %, solid when unset', () => {
  assert.equal(c.cardOpacity(undefined), 1)
  assert.equal(c.cardOpacity(NaN), 1)
  assert.equal(c.cardOpacity(75), 0.75)
  assert.equal(c.cardOpacity(10), 0.3)
  assert.equal(c.cardOpacity(140), 1)
})

// 22 Dec ideas #38: Hide all cards key
test('hide all cards: one press hides, the next brings them back', async () => {
  const st = await import('./.build/card-stack-store.mjs')
  assert.equal(st.cardsHidden.value, false)
  assert.equal(st.toggleCardsHidden(), true)
  assert.equal(st.cardsHidden.value, true)
  assert.equal(st.toggleCardsHidden(), false)
})
