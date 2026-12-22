// Deathloom fork: friends' league goal board (PoE1 and PoE2).
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/goal-board.mjs')
const gf = await import('./.build/group-files.mjs')

test('goals: cleaned, same text gets the same id, limits hold', () => {
  const g = m.makeGoal('  Earn\u0007 divines ', 50.9)
  assert.deepEqual(g, { id: 'earn-divines-50', text: 'Earn divines', target: 50 })
  assert.equal(m.makeGoal('', 1), null)
  assert.equal(m.makeGoal('Reach level 90', -3).target, 1)
  assert.equal(m.makeGoal('x', 1e12).target, m.MAX_TARGET)
  let b = m.emptyBoard()
  for (let i = 0; i < 40; i++) b = m.addGoal(b, `Goal ${i}`, 1)
  assert.equal(b.goals.length, m.MAX_GOALS)
  assert.equal(m.addGoal(m.addGoal(m.emptyBoard(), 'A', 1), 'a', 1).goals.length, 1)
  assert.equal(gf.isGroupKind('goals'), true)
})

test('progress: clamped to the target, removed with its goal', () => {
  let b = m.addGoal(m.addGoal(m.emptyBoard(), 'Earn divines', 50), 'Finish the campaign', 1)
  const id = b.goals[0].id
  b = m.setProgress(b, id, 70)
  assert.equal(b.mine[id], 50)
  b = m.setProgress(b, id, -1)
  assert.equal(b.mine[id], undefined)
  b = m.setProgress(b, 'nope', 3)
  b = m.setProgress(b, id, 12)
  b = m.removeGoal(b, id)
  assert.deepEqual(b.mine, {})
  assert.equal(b.goals.length, 1)
})

test('share string: round trip, junk refused, import adds goals and keeps progress', () => {
  let b = m.addGoal(m.emptyBoard(), 'Kill the Maven', 1)
  b = m.addGoal(b, 'Earn divines', 50)
  b = m.setProgress(b, 'earn-divines-50', 20)
  const s = m.encodeShare(m.shareOf(b, 'poe2', 'Dawn', 'Anna', 1000))
  assert.ok(s.startsWith(m.SHARE_PREFIX))
  const back = m.decodeShare(`hey use this ${s} thanks`)
  assert.equal(back.game, 'poe2')
  assert.equal(back.player, 'Anna')
  assert.equal(back.progress['earn-divines-50'], 20)
  assert.equal(m.decodeShare('OHGOALS1:!!!'), null)
  assert.equal(m.decodeShare(m.SHARE_PREFIX + btoa('{"goals":[]}')), null)
  assert.equal(m.decodeShare(m.SHARE_PREFIX + btoa('[1]')), null)

  const mine = m.addGoal(m.emptyBoard(), 'kill the maven', 1)
  const r = m.importShare(mine, back, 'Friend')
  assert.equal(r.added, 1)
  assert.equal(r.player, 'Anna')
  assert.equal(r.board.goals.length, 2)
  assert.equal(r.board.pasted.Anna.progress['earn-divines-50'], 20)
  // read back from storage shape
  assert.deepEqual(m.readBoard(JSON.parse(JSON.stringify(r.board))), r.board)
  assert.deepEqual(m.readBoard('x'), m.emptyBoard())
})

test('table: your goals with everyone, group file beats older pasted, other games and leagues left out', () => {
  let b = m.addGoal(m.addGoal(m.emptyBoard(), 'Earn divines', 50), 'Reach level 90', 1)
  b = m.setProgress(b, 'reach-level-90', 1)
  b = { ...b, pasted: { bob: { at: 100, progress: { 'earn-divines-50': 5 } } } }
  const shares = [
    { game: 'poe1', league: 'L', player: 'Bob', goals: b.goals, progress: { 'earn-divines-50': 40 }, at: 200, own: false },
    { game: 'poe1', league: 'L', player: 'Cat', goals: [{ id: 'reach-level-90', text: 'Reach level 90', target: 1 }, { id: 'six-link', text: 'Get a 6-link', target: 1 }], progress: { 'reach-level-90': 1 }, at: 50, own: false },
    { game: 'poe2', league: 'L', player: 'Dee', goals: b.goals, progress: {}, at: 50, own: false },
    { game: 'poe1', league: 'Other', player: 'Eve', goals: b.goals, progress: {}, at: 50, own: false },
    { game: 'poe1', league: 'L', player: 'me', goals: b.goals, progress: {}, at: 50, own: true }
  ]
  const t = m.goalTable(b, shares, 'poe1', 'L', 999)
  const div = t.rows.find(r => r.id === 'earn-divines-50')
  assert.deepEqual(div.players.map(p => [p.player, p.value, p.source]), [['You', 0, 'you'], ['Bob', 40, 'group']])
  const lvl = t.rows.find(r => r.id === 'reach-level-90')
  assert.deepEqual(lvl.players.map(p => p.player), ['You', 'Cat', 'Bob'])
  assert.equal(lvl.done, 2)
  assert.equal(lvl.total, 3)
  assert.deepEqual(t.others.map(o => [o.text, o.players]), [['Get a 6-link', ['Cat']]])
  assert.equal(m.pct(40, 50), 80)
})

test('ideas for both games', () => {
  for (const g of ['poe1', 'poe2']) {
    assert.ok(m.GOAL_IDEAS[g].length >= 5)
    for (const i of m.GOAL_IDEAS[g]) assert.ok(m.makeGoal(i.text, i.target))
  }
})

test('100 ideas #66: goal sets add what is missing, once', () => {
  for (const g of ['poe1', 'poe2']) {
    for (const set of m.GOAL_SETS[g]) {
      for (const goal of set.goals) assert.ok(m.GOAL_IDEAS[g].some(i => i.text === goal.text && i.target === goal.target), `${g} ${set.name}: "${goal.text}" is also an idea`)
    }
  }
  const start = m.GOAL_SETS.poe1[0]
  let b = m.addGoal(m.emptyBoard(), 'Finish the campaign', 1)
  assert.equal(m.setMissing(b, start), start.goals.length - 1)
  b = m.addGoalSet(b, start)
  assert.equal(b.goals.length, start.goals.length, 'no double goal')
  assert.equal(m.setMissing(b, start), 0)
  assert.equal(m.addGoalSet(b, start), b, 'nothing new: same board')
  const rich = m.addGoalSet(b, m.GOAL_SETS.poe1[2])
  assert.equal(rich.goals.length, b.goals.length + 1, 'the shared Divine Orb goal is not added twice')
})
