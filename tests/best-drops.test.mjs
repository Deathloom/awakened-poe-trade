// Deathloom fork (22 Dec ideas, #31): best drops this league (best-drops.ts) and the wall (group-share.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const b = await import('./.build/best-drops.mjs')
const g = await import('./.build/group-share.mjs')

test('drops keep the top 10 by value; the same item counts up; a new league starts over', () => {
  let s = { league: '', drops: [] }
  s = b.addBestDrop(s, 'Keepers', 'Mirror of Kalandra', 90000, 1)
  s = b.addBestDrop(s, 'Keepers', 'Divine Orb', 150, 2)
  s = b.addBestDrop(s, 'Keepers', 'Divine Orb', 160, 3)
  assert.deepEqual(s.drops.map(d => [d.name, d.count, d.value]), [['Mirror of Kalandra', 1, 90000], ['Divine Orb', 2, 160]])
  for (let i = 0; i < 12; i++) s = b.addBestDrop(s, 'Keepers', 'Card ' + i, 10 + i, 10 + i)
  assert.equal(s.drops.length, 10)
  assert.equal(s.drops.at(-1).name, 'Card 4')
  assert.deepEqual(b.addBestDrop(s, 'Next league', 'Exalted Orb', 5, 99).drops.map(d => d.name), ['Exalted Orb'])
  // no price or no league: unchanged
  assert.equal(b.addBestDrop(s, 'Keepers', 'Junk', 0, 1), s)
  assert.equal(b.addBestDrop(s, '', 'Junk', 3, 1), s)
})

test('undo takes one off and removes at zero; bad JSON reads empty', () => {
  let s = b.addBestDrop({ league: '', drops: [] }, 'L', 'Divine Orb', 150, 1)
  s = b.addBestDrop(s, 'L', 'Divine Orb', 150, 2)
  s = b.takeBestDrop(s, 'L', 'Divine Orb')
  assert.equal(s.drops[0].count, 1)
  assert.deepEqual(b.takeBestDrop(s, 'L', 'Divine Orb').drops, [])
  assert.deepEqual(b.parseBestDrops('nope'), { league: '', drops: [] })
  assert.deepEqual(b.parseBestDrops(JSON.stringify(s)), s)
})

test('shared drops are read safely and the wall ranks everyone by value', () => {
  assert.equal(g.readDrops({ top: [] }), null)
  const d = g.readDrops({ game: 'poe2', league: 'L', top: [{ name: 'Divine Orb', value: 300, count: 2 }, { name: '', value: 9 }, { name: 'x', value: -1 }], at: 5 })
  assert.deepEqual(d.top, [{ name: 'Divine Orb', value: 300, count: 2 }])
  const wall = g.dropsWall([
    { ...d, player: 'amy', own: false },
    { game: 'poe2', league: 'L', top: [{ name: 'Perfect Jeweller', value: 500, count: 1 }], at: 1, player: 'me', own: true },
    { game: 'poe1', league: 'L', top: [{ name: 'Mirror', value: 1e6, count: 1 }], at: 1, player: 'bob', own: false }
  ], 'poe2', 'L')
  assert.deepEqual(wall.map(r => [r.player, r.name]), [['me', 'Perfect Jeweller'], ['amy', 'Divine Orb']])
})
