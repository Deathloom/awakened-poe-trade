import { test } from 'node:test'
import assert from 'node:assert/strict'
const g = await import('./.build/session-goal.mjs')

test('session goal: reads only valid goals', () => {
  assert.deepEqual(g.parseGoal('{"kind":"maps","target":9.6}'), { kind: 'maps', target: 10 })
  assert.deepEqual(g.parseGoal('{"kind":"divines","target":2.55}'), { kind: 'divines', target: 2.6 })
  assert.equal(g.parseGoal('{"kind":"gold","target":5}'), null)
  assert.equal(g.parseGoal('{"kind":"maps","target":0}'), null)
  assert.equal(g.parseGoal('not json'), null)
  assert.equal(g.parseGoal(null), null)
})

test('session goal: progress for maps and divines', () => {
  assert.deepEqual(g.goalProgress({ kind: 'maps', target: 10 }, 7, 0, null), { done: 7, target: 10, pct: 70, reached: false, text: '7 of 10 maps' })
  assert.equal(g.goalProgress({ kind: 'maps', target: 10 }, 12, 0, null).text, '12 of 10 maps: reached')
  assert.equal(g.goalProgress({ kind: 'maps', target: 10 }, 12, 0, null).pct, 100)
  assert.equal(g.goalProgress({ kind: 'divines', target: 5 }, 0, 300, null), null)
  assert.deepEqual(g.goalProgress({ kind: 'divines', target: 5 }, 0, 300, 200), { done: 1.5, target: 5, pct: 30, reached: false, text: '1.5 of 5 divines profit' })
  assert.equal(g.goalProgress({ kind: 'divines', target: 5 }, 0, -50, 200).done, 0)
})
