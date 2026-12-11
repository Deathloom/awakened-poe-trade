// Deathloom fork: build guide / planner pages pasted instead of a build link
import test from 'node:test'
import assert from 'node:assert/strict'

const g = await import('./.build/guide-link.mjs')

test('guide link: maxroll guide and planner pages get a hint, build links do not', () => {
  const guide = g.guidePageHint('https://maxroll.gg/poe2/build-guides/poisonburst-arrow-pathfinder#changelog-header')
  assert.match(guide, /guide page/)
  assert.match(guide, /maxroll\.gg\/poe2\/pob\//)
  assert.match(g.guidePageHint('https://maxroll.gg/poe/build-guides/some-build'), /maxroll\.gg\/poe\/pob\//)
  assert.match(g.guidePageHint('https://www.maxroll.gg/poe2/planner/abc123'), /planner page/)
  assert.equal(g.guidePageHint('https://maxroll.gg/poe2/pob/v92eh06t'), null)
  assert.equal(g.guidePageHint('https://maxroll.gg/poe2/build-guides-not'), null)
  assert.equal(g.guidePageHint('https://evil.example/maxroll.gg/poe2/build-guides/x'), null)
  assert.equal(g.guidePageHint(''), null)
})
