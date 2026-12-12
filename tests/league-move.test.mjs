// Deathloom fork (12 Dec 2026): move off an ended league
import test from 'node:test'
import assert from 'node:assert/strict'
const lm = await import('./.build/league-move.mjs')

const index = {
  economyLeagues: [{ name: 'Conquerors of Wraeclast' }, { name: 'Hardcore Conquerors of Wraeclast' }],
  oldEconomyLeagues: [{ name: 'Forbidden Rites' }, { name: 'Hardcore Forbidden Rites' }],
  oldBuildLeagues: [{ name: 'SSF Forbidden Rites' }, { name: 7 }]
}
const listed = ['Conquerors of Wraeclast', 'Hardcore Conquerors of Wraeclast', 'SSF Conquerors of Wraeclast', 'Forbidden Rites', 'Hardcore Forbidden Rites', 'SSF Forbidden Rites', 'Standard', 'Hardcore']

test('baseLeague and leagueKind', () => {
  assert.equal(lm.baseLeague('HC SSF R Covens'), 'Covens')
  assert.equal(lm.baseLeague('Hardcore Forbidden Rites'), 'Forbidden Rites')
  assert.equal(lm.baseLeague('Rise of the Abyssal'), 'Rise of the Abyssal')
  assert.deepEqual(lm.leagueKind('HC SSF Mirage'), { hc: true, ssf: true, ruthless: false })
  assert.deepEqual(lm.leagueKind('Mirage'), { hc: false, ssf: false, ruthless: false })
})

test('a finished league moves to the current one of the same kind', () => {
  const st = lm.leagueState(index, [])
  assert.equal(lm.leagueToMoveTo('Forbidden Rites', listed, st), 'Conquerors of Wraeclast')
  assert.equal(lm.leagueToMoveTo('Hardcore Forbidden Rites', listed, st), 'Hardcore Conquerors of Wraeclast')
  assert.equal(lm.leagueToMoveTo('SSF Forbidden Rites', listed, st), 'SSF Conquerors of Wraeclast')
})

test('current, permanent and private leagues stay', () => {
  const st = lm.leagueState(index, [])
  for (const id of ['Conquerors of Wraeclast', 'Standard', 'Hardcore', 'Forbidden Rites (PL123)', undefined]) {
    assert.equal(lm.leagueToMoveTo(id, listed, st), null, String(id))
  }
})

test('poe.ninja down: the bundled list still knows ended leagues', () => {
  const st = lm.leagueState(null, ['Forbidden Rites', 'Runes of Aldur'])
  assert.equal(lm.leagueToMoveTo('Forbidden Rites', listed, st), 'Conquerors of Wraeclast')
  // nothing known about Mirage: stays
  assert.equal(lm.leagueToMoveTo('Mirage', ['Mirage', 'Standard'], st), null)
})

test('no league of the same kind left: stays', () => {
  const st = lm.leagueState(index, [])
  assert.equal(lm.leagueToMoveTo('Hardcore Forbidden Rites', ['Forbidden Rites', 'Hardcore Forbidden Rites', 'Conquerors of Wraeclast', 'Standard'], st), null)
})

test('a name poe.ninja calls current is never treated as ended', () => {
  const st = lm.leagueState({ economyLeagues: [{ name: 'Mirage' }] }, ['Mirage'])
  assert.equal(lm.leagueToMoveTo('Mirage', ['Mirage', 'Keepers'], st), null)
})
