// Deathloom fork (17 Dec 2026): the Conquerors Advisor (faction order per goal, army and
// build order from the bundled game data), on Gerhard's "an advisor of what is the best
// factions and strats"
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const a = await import('./.build/conquerors-advisor.mjs')

const here = dirname(fileURLToPath(import.meta.url))
const real = JSON.parse(readFileSync(join(here, '../renderer/public/data/poe2/conquerors.json'), 'utf8'))

test('conquerors advisor: saved goal is checked', () => {
  assert.equal(a.parseGoal('profit'), 'profit')
  assert.equal(a.parseGoal('hard'), 'hard')
  assert.equal(a.parseGoal(null), 'start')
  assert.equal(a.parseGoal('__proto__'), 'start')
})

test('conquerors advisor: every goal ranks the three castle factions with an army and a build order', () => {
  for (const g of a.GOALS) {
    const adv = a.adviseFactions(real, g.id)
    assert.deepEqual(adv.map(f => f.faction).sort(), ['Ezomyte', 'Karui', 'Maraketh'], g.id)
    for (const f of adv) {
      assert.ok(f.factionIndex != null, `${g.id} ${f.faction}: in the data`)
      assert.ok(f.army.some(s => s.role === 'front') && f.army.some(s => s.role === 'damage'), `${g.id} ${f.faction}: army roles`)
      assert.ok(f.army.every(s => s.troop.faction === f.factionIndex), `${g.id} ${f.faction}: own troops only`)
      assert.equal(new Set(f.army.map(s => s.troop.name)).size, f.army.length, `${g.id} ${f.faction}: no troop twice`)
      // a building comes after the one it needs
      const seen = new Set()
      for (const s of f.build.steps) {
        if (s.building.requires != null) assert.ok(seen.has(s.building.requires), `${g.id} ${f.faction}: ${s.building.name} before its requirement`)
        seen.add(s.building.i)
      }
      assert.ok(f.build.steps.some(s => s.building.cost === 0), `${g.id} ${f.faction}: starts from the free building`)
      assert.ok(f.sources.length && [...f.sources].every(u => /^https:\/\/[^/]+\//.test(u)))
    }
  }
})

test('conquerors advisor: goals pick what the guides agree on', () => {
  assert.equal(a.adviseFactions(real, 'start')[0].faction, 'Ezomyte')
  assert.equal(a.adviseFactions(real, 'profit')[0].faction, 'Maraketh')
  assert.equal(a.adviseFactions(real, 'hard')[0].faction, 'Karui')
  // profit builds the Maraketh Trading Posts; Karui builds the Jade Quarry its upgrades need
  const tp = a.adviseFactions(real, 'profit')[0].build.steps.map(s => s.building.name)
  assert.ok(tp.includes('Trading Post V'))
  const karui = a.adviseFactions(real, 'hard')[0].build.steps.map(s => s.building.name)
  assert.ok(karui.includes('Jade Quarry I') && karui.includes('Jade Carver'))
})

test('conquerors advisor: league start keeps to base troops from cheap buildings', () => {
  for (const f of a.adviseFactions(real, 'start')) {
    for (const s of f.army) {
      assert.equal(s.troop.from, null, `${f.faction}: ${s.troop.name} is an upgrade`)
      const c = a.recruitCost(real, s.troop)
      assert.ok(c == null || c <= a.START_BUDGET, `${f.faction}: ${s.troop.name} costs ${c}`)
    }
  }
})

test('conquerors advisor: farming points are well formed', () => {
  for (const g of a.GOALS) {
    assert.ok(a.FARMING[g.id].length >= 3, g.id)
    for (const p of a.FARMING[g.id]) {
      assert.ok(p.text.length > 20 && ['game', 'two', 'one', 'unsure'].includes(p.sure))
      assert.ok(p.sources.length && p.sources.every(u => /^https:\/\/[^/]+\//.test(u)))
    }
  }
})

// Conquerors card over the game (17 Dec 2026), shown by its hotkey
test('conquerors card: no plan shows the top pick for the goal and its first buildings', () => {
  const c = a.cardSummary(real, 'profit', { faction: null, plan: [], built: [] })
  assert.equal(c.faction, 'Maraketh')
  assert.equal(c.fromPlanner, false)
  assert.ok(c.army.length >= 3)
  assert.ok(c.next.length > 0 && c.next.length <= 3)
  const top = a.adviseFactions(real, 'profit')[0]
  assert.equal(c.left, top.build.steps.length)
  assert.deepEqual(c.next.map(b => b.i), top.build.steps.slice(0, 3).map(s => s.building.i))
  assert.equal(c.todo.length, 2)
})

test('conquerors card: a castle plan wins and built buildings drop off', () => {
  const ezo = a.adviseFactions(real, 'start').find(f => f.faction === 'Ezomyte')
  const plan = { faction: ezo.factionIndex, plan: ezo.build.picked, built: [] }
  const before = a.cardSummary(real, 'profit', plan)
  assert.equal(before.faction, 'Ezomyte')
  assert.equal(before.fromPlanner, true)
  const first = before.next[0].i
  const after = a.cardSummary(real, 'profit', { ...plan, built: [first] })
  assert.equal(after.left, before.left - 1)
  assert.ok(!after.next.some(b => b.i === first))
  const done = a.cardSummary(real, 'profit', { ...plan, built: ezo.build.steps.map(s => s.building.i) })
  assert.equal(done.left, 0)
  assert.deepEqual(done.next, [])
})

// backlog item 5 (17 Dec 2026): tick the next building off from the card's hotkey
test('conquerors card: ticking with no plan adopts the top pick and marks its first building', () => {
  const top = a.adviseFactions(real, 'profit').find(f => f.factionIndex != null && f.build.steps.length)
  const s = { faction: null, plan: [], built: [], commanders: {}, stash: { x: 1 } }
  const r = a.tickNextBuilding(real, 'profit', s)
  assert.equal(r.state.faction, top.factionIndex)
  assert.deepEqual(r.state.plan, top.build.picked)
  assert.deepEqual(r.state.built, [top.build.steps[0].building.i])
  assert.equal(r.building.i, top.build.steps[0].building.i)
  assert.deepEqual(r.state.stash, { x: 1 })
  assert.deepEqual(s.built, [])
})

test('conquerors card: ticking follows the plan order and stops when all are built', () => {
  const ezo = a.adviseFactions(real, 'start').find(f => f.faction === 'Ezomyte')
  let s = { faction: ezo.factionIndex, plan: ezo.build.picked, built: [] }
  const order = []
  for (let i = 0; i < ezo.build.steps.length; i++) {
    const r = a.tickNextBuilding(real, 'profit', s)
    order.push(r.building.i)
    s = r.state
  }
  assert.deepEqual(order, ezo.build.steps.map(st => st.building.i))
  assert.equal(a.tickNextBuilding(real, 'profit', s), null)
  assert.equal(a.cardSummary(real, 'profit', s).left, 0)
})
