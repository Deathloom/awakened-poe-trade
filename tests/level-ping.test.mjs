// Deathloom fork (backlog #11): level-up card.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/level-ping.mjs')
const node = (id, name) => ({ id, name, type: 'Normal' })
const plan = (over = {}) => ({
  level: 12, questPoints: 2, available: 13, phase: 1, kept: 0, keptIds: [], taken: 13, refund: [], ascendancy: [],
  phases: [{ title: 'Level 12', level: 12 }, { title: 'Level 30', level: 30 }],
  order: Array.from({ length: 20 }, (_, i) => node(i, `Node ${i + 1}`)),
  gems: [{ name: 'Lightning Warp', reqLevel: 13, support: false }, { name: 'Arc', reqLevel: 12, support: false }, { name: 'Added Lightning Damage', reqLevel: 13, support: true }],
  nextGems: [{ name: 'Arc', reqLevel: 12, support: false }, { name: 'Spell Echo', reqLevel: 38, support: true }],
  ...over
})
const quests = { className: 'Witch', start: [], notFromQuests: [], steps: [{ id: 'a', quest: 'Mercy Mission', act: 1, npc: 'Nessa', take: null, alsoOffered: [], buy: [{ name: 'Lightning Warp', reqLevel: 10, support: false, vendor: 'Nessa' }] }] }

test('gems usable from this level, skills first, with where to get them', () => {
  const p = m.levelPing(13, 12, 14, 13, plan(), quests)
  assert.deepEqual(p.gems.map(g => g.name), ['Lightning Warp', 'Added Lightning Damage'])
  assert.equal(p.gems[0].where, 'buy from Nessa')
  assert.equal(p.gems[1].where, '')
  assert.equal(p.unspent, 1)
  assert.deepEqual(p.next, ['Node 13'])
  assert.equal(m.pingWorthShowing(p), true)
})

test('points left over: up to three next passives', () => {
  const p = m.levelPing(20, 19, 21, 17, plan({ gems: [], taken: 15 }), null)
  assert.equal(p.unspent, 4)
  assert.deepEqual(p.next, ['Node 12', 'Node 13', 'Node 14'])
  assert.equal(m.pingWorthShowing(p), true)
  assert.equal(m.pingWorthShowing(m.levelPing(20, 19, 21, 20, plan({ gems: [] }), null)), false)
})

test('a new levelling tree one level past the picked one', () => {
  const p = m.levelPing(13, 12, 14, 13, plan({ gems: [{ name: 'Arc', reqLevel: 12, support: false }] }), null)
  assert.deepEqual(p.swap, { title: 'Level 30', add: ['Spell Echo'], drop: [] })
  assert.equal(m.levelPing(14, 13, 15, 14, plan(), null).swap, null)
})

test('no plan (PoB missing, PoE2): only the points', () => {
  const p = m.levelPing(9, 8, 10, 6, null, null)
  assert.deepEqual(p, { level: 9, unspent: 4, next: [], gems: [], swap: null })
  assert.equal(m.levelPing(9, 8, 10, null, null, null).unspent, null)
})

test('spent passives from the log', () => {
  assert.equal(m.spentPassives(null), null)
  assert.equal(m.spentPassives({ firstLevel: 5, alloc: { A: 1 } }), null)
  assert.equal(m.spentPassives({ firstLevel: 2, alloc: { A: 1, B: 2 } }), 3)
  assert.equal(m.spentPassives({ firstLevel: 30, alloc: { A: 1, B: 2 }, passivesSnap: { total: 40, allocated: 35, logCount: 1 } }), 37)
})

test('several level-ups at once: gems and tree of every level passed', () => {
  const p = m.levelPing(13, 11, 14, 13, plan(), null)
  assert.deepEqual(p.gems.map(g => g.name), ['Arc', 'Lightning Warp', 'Added Lightning Damage'])
  assert.equal(p.swap.title, 'Level 30')
  assert.equal(m.levelPing(13, 12, null, 5, plan(), null).unspent, null)
})

test('a gem a quest offers next to the pick counts as a quest reward', () => {
  const q = { ...quests, steps: [{ id: 'b', quest: 'The Caged Brute', act: 1, npc: 'Nessa', take: null, alsoOffered: ['Lightning Warp'], buy: [] }] }
  assert.equal(m.levelPing(13, 12, 14, 13, plan(), q).gems[0].where, 'quest reward: The Caged Brute')
})
