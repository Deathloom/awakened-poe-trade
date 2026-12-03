// Deathloom fork (N12, N14): group race card and shared shopping lists.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/group-share.mjs')
const gf = await import('./.build/group-files.mjs')

test('group files: one JSON line after the comment, objects only', () => {
  const text = gf.groupFileText({ a: 1 })
  assert.ok(text.startsWith('#'))
  assert.deepEqual(gf.parseGroupFile(text), { a: 1 })
  assert.equal(gf.parseGroupFile('# x\n[1,2]'), null)
  assert.equal(gf.parseGroupFile('not json'), null)
  assert.equal(gf.isGroupKind('race'), true)
  assert.equal(gf.isGroupKind('../x'), false)
})

test('race card: cleaned, this game and league, highest level first', () => {
  assert.equal(m.readRace({ char: '', level: 5 }), null)
  const a = { ...m.readRace({ char: 'Anna\u0007', level: 95.7, cls: 'Witch', campaignMs: 7_200_000, league: 'L', game: 'poe1' }), player: 'anna', own: false }
  assert.equal(a.char, 'Anna')
  assert.equal(a.level, 95)
  const b = { ...m.readRace({ char: 'Bob', level: 95, campaignMs: 5_000_000, league: 'L' }), player: 'bob', own: true }
  const c = { ...m.readRace({ char: 'Carl', level: 99, league: 'Other' }), player: 'carl', own: false }
  const d = { ...m.readRace({ char: 'Dee', level: 50, league: 'L', game: 'poe2' }), player: 'dee', own: false }
  assert.deepEqual(m.raceTable([a, b, c, d], 'poe1', 'L').map(r => r.char), ['Bob', 'Anna'])
  assert.equal(m.hms(5_400_000), '1:30')
  assert.equal(m.hms(0), '–')
})

test('shared shopping: merged by name, your sell list first, own list left out', () => {
  const lists = [
    { ...m.readShopping({ names: ['Tabula Rasa', 'Arc'], game: 'poe1' }), player: 'anna', own: false },
    { ...m.readShopping({ names: ['tabula rasa', 'Headhunter'] }), player: 'bob', own: false },
    { ...m.readShopping({ names: ['Mageblood'] }), player: 'me', own: true }
  ]
  const w = m.groupWants(lists, 'poe1', ['Headhunter'])
  assert.deepEqual(w.map(x => [x.name, x.players, x.youSell]), [
    ['Headhunter', ['bob'], true],
    ['Tabula Rasa', ['anna', 'bob'], false],
    ['Arc', ['anna'], false]
  ])
  assert.equal(m.readShopping({ names: 'x' }), null)
})
