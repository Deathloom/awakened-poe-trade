// Deathloom fork (layout review 22 Dec 2026, step 3): Learn → Guides and sites (guide-sites.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const g = await import('./.build/guide-sites.mjs')

test('each game has its own groups; every link is https and named', () => {
  for (const game of ['poe1', 'poe2']) {
    const groups = g.guideGroups(game)
    assert.deepEqual(groups.map(x => x.title), ['Official', 'Learn the game', 'Prices, filters and crafting', 'Builds', 'Videos (YouTube)'])
    for (const grp of groups) {
      assert.ok(grp.sites.length > 0, `${game} ${grp.title}`)
      for (const s of grp.sites) {
        assert.match(s.url, /^https:\/\//)
        assert.ok(s.name && s.what)
        assert.doesNotMatch(s.url, /poedb|poe2db/)
        // videos only in their own group, and only from youtube.com itself
        if (grp.title === 'Videos (YouTube)') assert.match(s.url, /^https:\/\/www\.youtube\.com\//)
        else assert.doesNotMatch(s.url, /youtube|youtu\.be/)
      }
    }
  }
  assert.ok(g.guideGroups('poe2')[0].sites.some(s => s.url.includes('2212')), 'PoE2 patch notes forum')
  assert.ok(!g.guideGroups('poe2').flatMap(x => x.sites).some(s => s.url.includes('poelab')), 'no Lab in PoE2')
  assert.deepEqual(g.guideGroups(undefined), g.guideGroups('poe1'))
})
