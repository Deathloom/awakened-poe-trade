// Deathloom fork (N13): friends' activity feed.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/friends-feed.mjs')

test('friends feed: board posts, replies and builds, newest first', () => {
  const listings = [
    { number: 1, kind: 'sell', name: 'Headhunter', author: 'anna', created: 100, mine: false, price: { amount: 30, currency: 'divine' }, comments: [{ author: 'Bob', created: 300, type: 'note' }] },
    { number: 2, kind: 'give', name: 'Tabula Rasa', author: 'bob', created: 200, mine: true, comments: [{ author: 'anna', created: 400, type: 'claim' }] },
    { number: 3, kind: 'wanted', name: 'Mageblood', author: 'carl', created: 0, mine: false, comments: [] }
  ]
  const builds = [{ player: 'anna', name: 'RF Jugg', kind: 'changed', time: 350 }, { player: 'carl', name: 'CoC', kind: 'new', time: 50 }]
  const f = m.friendsFeed(listings, builds, 'BOB')
  assert.deepEqual(f.map(l => `${l.who} ${l.text}`), [
    'anna claimed your Tabula Rasa',
    'anna updated the build RF Jugg',
    "You replied on anna's Headhunter",
    'You give away Tabula Rasa',
    'anna sells Headhunter for 30 divine',
    'carl shared a new build CoC'
  ])
  assert.equal(f[0].listing, 2)
  assert.equal(m.friendsFeed(listings, builds, '', 2).length, 2)
})

test('friends feed: ago text', () => {
  assert.equal(m.agoText(0, 30_000), 'just now')
  assert.equal(m.agoText(0, 5 * 60_000), '5 min ago')
  assert.equal(m.agoText(0, 3 * 3600_000), '3 h ago')
  assert.equal(m.agoText(0, 72 * 3600_000), '3 days ago')
})
