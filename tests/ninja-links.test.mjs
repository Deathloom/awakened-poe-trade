// Deathloom fork: Web tab (poe.ninja) saved links.
import test from 'node:test'
import assert from 'node:assert/strict'

const { ninjaLinks, ninjaHome, ninjaPageGame } = await import('./.build/ninja-links.mjs')

test('web tab links: stash tracker in PoE1 only, game in the path', () => {
  assert.deepEqual(ninjaLinks('poe1').map(l => l.url), [
    'https://poe.ninja/poe1/stash', 'https://poe.ninja/poe1/builds', 'https://poe.ninja/poe1/economy', 'https://poe.ninja/account'
  ])
  assert.deepEqual(ninjaLinks('poe2').map(l => l.url), [
    'https://poe.ninja/poe2/builds', 'https://poe.ninja/poe2/economy', 'https://poe.ninja/account'
  ])
  assert.equal(ninjaHome('poe1'), 'https://poe.ninja/poe1/stash')
  assert.equal(ninjaHome('poe2'), 'https://poe.ninja/poe2/builds')
  for (const g of ['poe1', 'poe2']) {
    for (const l of ninjaLinks(g)) assert.equal(new URL(l.url).hostname, 'poe.ninja')
  }
})

test('web tab: which game a page is for', () => {
  assert.equal(ninjaPageGame('https://poe.ninja/poe1/economy/covens/currency'), 'poe1')
  assert.equal(ninjaPageGame('https://poe.ninja/poe2/builds'), 'poe2')
  assert.equal(ninjaPageGame('https://poe.ninja/account'), undefined)
  assert.equal(ninjaPageGame('https://poe.ninja/poe1x'), undefined)
  assert.equal(ninjaPageGame('https://evil.example/poe1/stash'), undefined)
  assert.equal(ninjaPageGame('http://poe.ninja/poe1/stash'), undefined)
  assert.equal(ninjaPageGame('not a url'), undefined)
})
