// Deathloom fork: build guide / planner pages pasted instead of a build link
import test from 'node:test'
import assert from 'node:assert/strict'

const g = await import('./.build/guide-link.mjs')

test('guide link: maxroll guide and planner pages get a hint, build links do not', () => {
  const guide = g.guidePageHint('https://maxroll.gg/poe2/build-guides/poisonburst-arrow-pathfinder#changelog-header', 'poe2')
  assert.match(guide, /guide page/)
  assert.match(guide, /maxroll\.gg\/poe2\/pob\//)
  assert.match(g.guidePageHint('https://maxroll.gg/poe/build-guides/some-build', 'poe1'), /maxroll\.gg\/poe\/pob\//)
  assert.match(g.guidePageHint('https://www.maxroll.gg/poe2/planner/abc123', 'poe2'), /planner page/)
  assert.equal(g.guidePageHint('https://maxroll.gg/poe2/pob/v92eh06t', 'poe2'), null)
  assert.equal(g.guidePageHint('https://maxroll.gg/poe2/build-guides-not', 'poe2'), null)
  assert.equal(g.guidePageHint('https://evil.example/maxroll.gg/poe2/build-guides/x', 'poe2'), null)
  assert.equal(g.guidePageHint('', 'poe2'), null)
  assert.match(g.guidePageHint('https://mobalytics.gg/poe-2/builds/cyclone-duelist-build-leveling-starter', 'poe2'), /BuildPlanner/)
  assert.match(g.guidePageHint('https://mobalytics.gg/poe-2/builds/x', 'poe1'), /is for PoE2/)
  assert.equal(g.guidePageHint('https://mobalytics.gg/poe/builds/x', 'poe1'), null)
  // the other game's page: say so, don't send them to the wrong build link
  assert.match(g.guidePageHint('https://maxroll.gg/poe/build-guides/x', 'poe2'), /is for PoE1/)
  assert.match(g.guidePageHint('https://maxroll.gg/poe2/build-guides/x', 'poe1'), /is for PoE2/)
})
