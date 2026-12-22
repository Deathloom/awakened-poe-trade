// Deathloom fork (17 Dec 2026): where you die, per league (zone-deaths.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const z = await import('./.build/zone-deaths.mjs')

const L = (t, text) => `2026/12/17 ${t}:00 1 abc [INFO Client 1] ${text}`
const enter = (t, zone) => L(t, `: You have entered ${zone}.`)
const slain = (t, who) => L(t, `: ${who} has been slain.`)

test('visits and your deaths count per zone, others\' deaths don\'t', () => {
  const s = z.applyZoneLines({ leagues: {} }, [
    enter('10:00', 'Bluff'), slain('10:01', 'Hero'), slain('10:02', 'Friend'),
    enter('10:05', 'Hideout'), enter('10:06', 'Bluff'), slain('10:07', 'Hero')
  ], 'en', 'Hero', 'Dawn')
  assert.deepEqual(s.leagues.Dawn.zones.Bluff, { visits: 2, deaths: 2 })
  assert.deepEqual(s.leagues.Dawn.zones.Hideout, { visits: 1, deaths: 0 })
  assert.equal(s.leagues.Dawn.here, 'Bluff')
})

test('no character name yet: every death counts; no league: nothing kept', () => {
  const s = z.applyZoneLines({ leagues: {} }, [enter('10:00', 'Bluff'), slain('10:01', 'Anyone')], 'en', '', 'Dawn')
  assert.equal(s.leagues.Dawn.zones.Bluff.deaths, 1)
  assert.equal(z.applyZoneLines({ leagues: {} }, [enter('10:00', 'Bluff')], 'en', '', ''), null)
  assert.equal(z.applyZoneLines({ leagues: {} }, ['nothing here'], 'en', '', 'Dawn'), null)
})

test('deadliest zones: most deaths first, only zones with deaths', () => {
  let s = { leagues: {} }
  s = z.applyZoneLines(s, [enter('10:00', 'A'), slain('10:01', 'Me'), enter('10:02', 'B'), slain('10:03', 'Me'), slain('10:04', 'Me'), enter('10:05', 'C')], 'en', 'Me', 'Dawn')
  assert.deepEqual(z.deadliestZones(s, 'Dawn').map(r => r.name), ['B', 'A'])
  assert.deepEqual(z.deadliestZones(s, 'Other'), [])
})

test('leagues are kept apart and only the newest few are kept', () => {
  let s = { leagues: {} }
  for (let i = 0; i < z.MAX_LEAGUES + 2; i++) s = z.applyZoneLines(s, [enter('10:00', 'A')], 'en', 'Me', `L${i}`, 1000 + i)
  assert.equal(Object.keys(s.leagues).length, z.MAX_LEAGUES)
  assert.ok(!('L0' in s.leagues))
  assert.ok('L5' in s.leagues)
})

test('stored data is checked', () => {
  const raw = JSON.stringify({ leagues: { Dawn: { zones: { A: { visits: 2, deaths: -1 }, __proto__: { visits: 1 } }, here: 'A', updatedAt: 5 }, Bad: null } })
  const s = z.parseZoneDeaths(raw)
  assert.deepEqual(s.leagues.Dawn.zones.A, { visits: 2, deaths: 0 })
  assert.ok(!('Bad' in s.leagues))
  assert.deepEqual(z.parseZoneDeaths('x'), { leagues: {} })
})

// 22 Dec ideas #13: maps visited this league
test('maps: the zone entered right after a map area is generated is kept once', () => {
  const gen = (t, code) => `2026/12/17 ${t}:00 1 abc [DEBUG Client 1] Generating level 80 area "${code}" with seed 7`
  const s = z.applyZoneLines({ leagues: {} }, [
    gen('10:00', 'MapWorldsStrand'), enter('10:00', 'Strand'),
    gen('10:05', 'HideoutFelled'), enter('10:05', 'Felled Hideout'),
    gen('10:06', 'MapWorldsStrand'), enter('10:06', 'Strand'),
    gen('10:09', 'MapWorldsCrimsonTemple'), enter('10:09', 'Crimson Temple'),
    gen('10:12', '1_1_town'), enter('10:12', 'Lioneye\'s Watch')
  ], 'en', 'Hero', 'Dawn')
  assert.deepEqual(z.mapsVisited(s, 'Dawn'), ['Strand', 'Crimson Temple'])
  assert.deepEqual(z.mapsVisited(s, 'Other'), [])
  // survives a save and load
  assert.deepEqual(z.mapsVisited(z.parseZoneDeaths(JSON.stringify(s)), 'Dawn'), ['Strand', 'Crimson Temple'])
})
