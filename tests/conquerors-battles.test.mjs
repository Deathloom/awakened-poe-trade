// Deathloom fork (17 Dec 2026): Conquerors battle log from Client.txt
import test from 'node:test'
import assert from 'node:assert/strict'
const b = await import('./.build/conquerors-battles.mjs')

const area = (t, code, level = 65) => `2026/12/17 ${t} 123456 abc [DEBUG Client 1] Generating level ${level} area "${code}" with seed 42`
const ms = (t) => { const [h, m, s] = t.split(':').map(Number); return new Date(2026, 11, 17, h, m, s).getTime() }

test('a Conquerors area starts a battle, the next area ends and times it', () => {
  let s = b.applyBattleLines({ battles: [] }, [area('10:00:00', 'Conquerors_Docks')], 'en')
  assert.equal(s.battles.length, 1)
  assert.equal(s.battles[0].ms, null)
  assert.equal(s.battles[0].start, ms('10:00:00'))
  s = b.applyBattleLines(s, [area('10:04:05', 'HideoutFelled', 1)], 'en')
  assert.equal(s.battles.length, 1)
  assert.equal(s.battles[0].ms, 245000)
})

test('other areas and lines change nothing', () => {
  assert.equal(b.applyBattleLines({ battles: [] }, [area('10:00:00', 'MapBluff'), '2026/12/17 10:00:01 x [INFO Client 1] : You have entered Bluff.'], 'en'), null)
})

test('the same line twice is counted once', () => {
  const l = area('10:00:00', 'Conquerors_Carver')
  const s = b.applyBattleLines({ battles: [] }, [l, l], 'en')
  assert.equal(s.battles.length, 1)
})

test('a battle left open over two hours is kept but not timed', () => {
  const s = b.applyBattleLines({ battles: [] }, [area('08:00:00', 'Conquerors_Docks'), area('11:00:00', 'Conquerors_Docks')], 'en')
  assert.equal(s.battles.length, 2)
  assert.equal(s.battles[0].ms, 0)
  assert.equal(b.battleTime(s.battles[0].ms), 'not timed')
})

test('summary groups by battle, newest first, averages timed runs only', () => {
  const s = { battles: [
    { code: 'Conquerors_Docks', level: 65, start: 1, ms: 60000 },
    { code: 'Conquerors_Docks', level: 65, start: 3, ms: 120000 },
    { code: 'Conquerors_Docks', level: 65, start: 5, ms: 0 },
    { code: 'Conquerors_Village_Offense_Endgame_Story', level: 65, start: 9, ms: null }
  ] }
  const sum = b.summariseBattles(s)
  assert.equal(sum[0].name, 'Village offense endgame story')
  assert.equal(sum[0].avgMs, null)
  assert.equal(sum[1].runs, 3)
  assert.equal(sum[1].avgMs, 90000)
  assert.equal(b.battleTime(90000), '1 min 30 s')
  assert.equal(b.battleTime(3725000), '1 h 02 min')
})

test('stored data is checked and capped', () => {
  const raw = JSON.stringify({ battles: [{ code: 'Conquerors_Docks', level: 65, start: 1, ms: 5 }, { code: 'MapBluff', start: 1 }, null, { code: 'Conquerors_Carver', start: -4, ms: 'x' }] })
  const s = b.parseBattles(raw)
  assert.equal(s.battles.length, 2)
  assert.deepEqual(s.battles[1], { code: 'Conquerors_Carver', level: 0, start: 0, ms: null })
  assert.deepEqual(b.parseBattles('nope'), { battles: [] })
  const many = { battles: Array.from({ length: b.MAX_BATTLES + 5 }, (_, i) => ({ code: 'Conquerors_Docks', level: 65, start: i, ms: 1 })) }
  assert.equal(b.parseBattles(JSON.stringify(many)).battles.length, b.MAX_BATTLES)
})
