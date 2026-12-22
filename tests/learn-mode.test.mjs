// Deathloom fork (new-player mode, first cut, 22 Dec 2026): Learning mode and Start here
import test from 'node:test'
import assert from 'node:assert/strict'
const lm = await import('./.build/learning-mode.mjs')
const sh = await import('./.build/start-here.mjs')

test('Learning mode: off unless chosen; New turns it on; Learn goes first', () => {
  assert.deepEqual(lm.parseLearning(null), { on: false })
  assert.deepEqual(lm.parseLearning('{"on":true,"experience":"new"}'), { on: true, experience: 'new' })
  assert.deepEqual(lm.parseLearning('{"on":1,"experience":"pro"}'), { on: false })
  assert.deepEqual(lm.fromExperience('new'), { on: true, experience: 'new' })
  assert.deepEqual(lm.fromExperience('some'), { on: false, experience: 'some' })
  const tabs = [{ key: 'overview' }, { key: 'mapping' }]
  const learn = { key: 'learn' }
  assert.deepEqual(lm.orderTabs(tabs, true, learn).map(t => t.key), ['learn', 'overview', 'mapping'])
  assert.deepEqual(lm.orderTabs(tabs, false, learn).map(t => t.key), ['overview', 'mapping'])
})

test('Start here: same steps in both games, per-game words, auto ticks from what Orbhoarder sees', () => {
  const p1 = sh.startSteps('poe1')
  const p2 = sh.startSteps('poe2')
  assert.deepEqual(p1.map(s => s.id), p2.map(s => s.id))
  assert.ok(p1.length >= 10 && p1.length <= 12)
  assert.match(p2.find(s => s.id === 'maps').label, /waystone/)
  assert.match(p1.find(s => s.id === 'currency').how, /Chaos/)
  assert.match(p2.find(s => s.id === 'currency').how, /Exalted/)
  const none = { league: false, charLevel: 0, priceChecks: 0, maps: 0, trades: 0 }
  assert.equal(sh.stepStates(p1, none, []).filter(s => s.done).length, 0)
  const some = { league: true, charLevel: 14, priceChecks: 3, maps: 1, trades: 0 }
  const st = sh.stepStates(p1, some, ['filter'])
  const done = st.filter(s => s.done).map(s => s.id)
  assert.deepEqual(done.sort(), ['filter', 'guide', 'league', 'level12', 'maps', 'price'].sort())
  assert.equal(st.find(s => s.id === 'league').byGame, true)
  assert.equal(st.find(s => s.id === 'filter').byGame, false)
  assert.equal(sh.progressText(st), `6 of ${p1.length} done`)
})

test('ticks toggle and read back safely; every step says where to go', () => {
  assert.deepEqual(sh.toggleTick(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(sh.toggleTick(['a', 'b'], 'a'), ['b'])
  assert.deepEqual(sh.parseTicks('nope'), [])
  assert.deepEqual(sh.parseTicks('["a",3]'), ['a'])
  for (const s of sh.startSteps('poe1')) assert.match(s.go, /^[a-z]+\/[a-z]+$/)
})
