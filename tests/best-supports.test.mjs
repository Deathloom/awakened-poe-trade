// Deathloom fork (backlog #35): PoE2 best support gems.
import test from 'node:test'
import assert from 'node:assert/strict'
const { supportGroups, supportRows, fmtPct, statLabel } = await import('./.build/best-supports.mjs')

const gem = (name, support = false, enabled = true) => ({ name, support, enabled })

test('best supports: groups with an active gem, main first, item skills and off groups left out', () => {
  const groups = [
    { index: 1, enabled: true, gems: [gem('Frost Bomb'), gem('Ice Bite', true)] },
    { index: 2, enabled: true, main: true, label: 'Boss', gems: [gem('Fireball'), gem('Fire Mastery', true)] },
    { index: 3, enabled: true, source: 'Item:1', gems: [gem('Lightning Bolt')] },
    { index: 4, enabled: false, gems: [gem('Ember Fusillade')] },
    { index: 5, enabled: true, gems: [gem('Ice Bite', true)] },
    { index: 6, enabled: true, gems: [gem('Spark', false, false), gem('Comet')] }
  ]
  assert.deepEqual(supportGroups(groups), [
    { index: 2, label: 'Boss (main)', main: true },
    { index: 1, label: 'Frost Bomb', main: false },
    { index: 6, label: 'Comet', main: false }
  ])
  assert.deepEqual(supportGroups(null), [])
})

test('best supports: rows with gain, marks and what they cost', () => {
  const reply = {
    group: 2, skill: 'Fireball', stat: 'CombinedDPS', base: 1000, tried: 37,
    options: [
      { name: 'Controlled Destruction', old: 1000, new: 1250, pct: 25, summary: [
        { stat: 'CombinedDPS', label: 'Combined DPS', old: 1000, new: 1250, diff: 250, pct: 25 },
        { stat: 'Mana', label: 'Mana', old: 400, new: 352, diff: -48, pct: -12 },
        { stat: 'FireResist', label: 'Fire Res', old: 75, new: 70, diff: -5, pct: -6.6 }
      ] },
      { name: 'Uhtred\'s Augury', lineage: true, usedElsewhere: true, old: 1000, new: 1034, summary: [] },
      { name: 'Something', old: 0, new: 50, summary: [] }
    ]
  }
  const rows = supportRows(reply)
  assert.deepEqual(rows[0], { name: 'Controlled Destruction', gainPct: 25, lineage: false, usedElsewhere: false, costs: ['Mana −12%', 'Fire Res −5'] })
  assert.deepEqual({ ...rows[1], gainPct: 0 }, { name: 'Uhtred\'s Augury', gainPct: 0, lineage: true, usedElsewhere: true, costs: [] })
  assert.ok(Math.abs(rows[1].gainPct - 3.4) < 1e-9)
  assert.equal(rows[2].gainPct, null)
  assert.deepEqual(supportRows(null), [])
  assert.equal(fmtPct(25), '+25%')
  assert.equal(fmtPct(3.44), '+3.4%')
  assert.equal(fmtPct(-12), '−12%')
  assert.equal(fmtPct(-4.25), '−4.3%')
  assert.equal(statLabel('MinionDPS'), 'minion DPS')
  assert.equal(statLabel('CombinedDPS'), 'DPS')
})
