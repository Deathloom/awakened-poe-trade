// Deathloom fork (backlog #37): league-start picker.
import test from 'node:test'
import assert from 'node:assert/strict'
const { starterChoices, starterLine } = await import('./.build/starter-picker.mjs')

test('starter picker: your own builds, none while a friend\'s folder is shown', () => {
  const list = { builds: ['1.0\\Monk\\Starter.xml', 'Old.xml'], active: 'Old.xml', own: 'Gerhard', player: 'Gerhard' }
  assert.deepEqual(starterChoices(list), [
    { path: '1.0\\Monk\\Starter.xml', label: '1.0/Monk/Starter' },
    { path: 'Old.xml', label: 'Old' }
  ])
  assert.deepEqual(starterChoices({ ...list, player: 'Friend' }), [])
  assert.equal(starterChoices({ builds: ['A.xml'], active: null }).length, 1)
  assert.deepEqual(starterChoices(null), [])
  assert.equal(starterChoices({ builds: ['a.xml', 'b.xml', 'c.xml'], active: null }, 2).length, 2)
})

test('starter picker: one line on the active build', () => {
  assert.equal(starterLine({ name: 'x', className: 'Witch', ascendancy: 'Infernalist', level: 12, mainSkill: 'Fireball', stats: {} }), 'Infernalist, level 12: Fireball')
  assert.equal(starterLine({ name: 'My build', stats: {} }), 'My build')
  assert.equal(starterLine(null), '')
})
