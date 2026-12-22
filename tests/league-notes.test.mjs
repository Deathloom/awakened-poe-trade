// Deathloom fork (100 ideas #85): league notes.
import test from 'node:test'
import assert from 'node:assert/strict'

const n = await import('./.build/league-notes.mjs')

test('league notes: one per league, empty removes, newest 10 kept', () => {
  let s = n.setLeagueNote({}, 'Keepers', 'farm Breach', 1)
  s = n.setLeagueNote(s, '', 'no league yet', 2)
  assert.deepEqual(Object.keys(s).sort(), ['Keepers', 'No league'])
  assert.equal(n.setLeagueNote(s, 'Keepers', '   ', 3).Keepers, undefined)
  assert.equal(n.setLeagueNote(s, 'X', 'y'.repeat(n.MAX_NOTE + 10), 4).X.text.length, n.MAX_NOTE)
  for (let i = 0; i < 12; i++) s = n.setLeagueNote(s, `L${i}`, 'x', 10 + i)
  assert.equal(Object.keys(s).length, 10)
  assert.ok(!('Keepers' in s), 'the oldest went')
  assert.deepEqual(n.parseLeagueNotes(JSON.stringify(s)), s)
  assert.deepEqual(n.parseLeagueNotes('[1]'), {})
})
