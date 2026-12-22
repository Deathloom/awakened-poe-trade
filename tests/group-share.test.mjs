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
  assert.equal(gf.isGroupKind('learn'), true, '100 ideas #56')
  assert.equal(gf.isGroupKind('watch'), true, '100 ideas #69')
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
  // 22 Dec ideas #33: an item on your own list too is marked
  const both = m.groupWants([...lists, { ...m.readShopping({ names: ['Arc'] }), player: 'me', own: true }], 'poe1', [])
  assert.equal(both.find(x => x.name === 'Arc').youWant, true)
  assert.equal(both.find(x => x.name === 'Tabula Rasa').youWant, false)
})

// Deathloom fork (backlog #39): status chips
test('status: read, game filter, stale and dropped', async () => {
  const g = await import('./.build/group-share.mjs')
  assert.equal(g.readStatus({ status: 'nap' }), null)
  const s = g.readStatus({ status: 'trade', note: 'selling\u0007divs', game: 'poe2', at: 5 })
  assert.deepEqual(s, { game: 'poe2', status: 'trade', note: 'selling divs', at: 5 })
  const now = 100 * 3600_000
  const rows = [
    { game: 'poe1', status: 'ready', note: '', at: now - 60_000, player: 'a', own: false },
    { game: 'poe1', status: 'afk', note: '', at: now - 4 * 3600_000, player: 'b', own: false },
    { game: 'poe1', status: 'trade', note: '', at: now - 30 * 3600_000, player: 'c', own: false },
    { game: 'poe2', status: 'ready', note: '', at: now, player: 'd', own: false },
    { game: 'poe1', status: 'afk', note: '', at: now - 7200_000, player: 'me', own: true }
  ]
  const list = g.statusList(rows, 'poe1', now)
  assert.deepEqual(list.map(r => r.player), ['me', 'a', 'b'])
  assert.deepEqual(list.map(r => r.stale), [false, false, true])
})

// Deathloom fork (backlog #40): weekly group recap
test('week: read, sum, fun lines, Discord text', async () => {
  const g = await import('./.build/group-share.mjs')
  assert.equal(g.readWeek({ maps: 0 }), null)
  const now = 30 * 86_400_000
  const w = (player, maps, hours, profit, extra = {}) => ({ ...g.readWeek({ game: 'poe1', maps, hours, profit, best: 'Essence', at: now - 3600_000, ...extra }), player, own: player === 'me' })
  const gw = g.groupWeek([
    w('me', 40, 5, 2000),
    w('anna', 60, 6, 1800),
    w('pieter', 10, 0.5, 900),
    w('old', 99, 9, 9999, { at: now - 8 * 86_400_000 }),
    w('two', 5, 1, 10, { game: 'poe2' })
  ], 'poe1', '', now)
  assert.deepEqual(gw.rows.map(r => r.player), ['me', 'anna', 'pieter'])
  assert.equal(gw.maps, 110)
  assert.equal(gw.mostMaps.player, 'anna')
  assert.equal(gw.bestPerHour.player, 'me') // pieter has under an hour
  const text = g.groupWeekText(gw, 'poe1', (n) => `${Math.round(n)}c`)
  assert.match(text, /^\*\*Group week\*\* \(PoE1\): 3 players, 110 maps, 11.5 h, 4700c/)
  assert.match(text, /You: 40 in 5.0 h, 2000c \(400c\/h\), mostly Essence/)
  assert.equal(g.groupWeek([], 'poe1', '', now), null)
})

test('100 ideas #56: Start here progress shared with the group', () => {
  assert.equal(m.readLearn({ total: 0 }), null, 'no steps, nothing to show')
  const l = m.readLearn({ game: 'poe2', char: 'Mira\u0007', done: ['league', 'league', 'Bad Id!', 'guide', 5], total: 11, next: 'Reach level 12', at: 9 })
  assert.deepEqual(l, { game: 'poe2', char: 'Mira', done: ['league', 'guide'], total: 11, next: 'Reach level 12', at: 9 })
  assert.equal(m.readLearn({ done: ['a', 'b'], total: 2, next: 'stale' }).next, '', 'all done: no next step')
  const rows = m.learnRows([
    { ...l, player: 'Bo', own: false },
    { ...l, game: 'poe1', player: 'Al', own: false },
    { ...l, done: ['league'], player: 'Cy', own: true }
  ], 'poe2')
  assert.deepEqual(rows.map(r => r.player), ['Cy', 'Bo'], 'this game only, most steps left first')
})

test('100 ideas #69: group price watch', () => {
  assert.equal(m.readWatch({ items: [] }), null)
  const w = m.readWatch({ game: 'poe1', league: 'K', items: [
    { ns: 'UNIQUE', name: 'Mageblood', label: 'Mageblood', lines: [{ dir: 'below', value: 150, unit: 'div' }, { dir: 'sideways', value: 1, unit: 'div' }] },
    { ns: 'bad ns', name: 'x' },
    { ns: 'ITEM', name: 'Divine Orb', variant: '', label: '' }
  ], at: 3 })
  assert.equal(w.items.length, 2)
  assert.deepEqual(w.items[0].lines, [{ dir: 'below', value: 150, unit: 'div' }], 'odd alert lines dropped')
  assert.equal(w.items[1].label, 'Divine Orb'); assert.ok(!('variant' in w.items[1]))
  const rows = m.groupWatchRows([{ ...w, player: 'Bo', own: false }, { ...w, items: [w.items[0]], player: 'Al', own: true }, { ...w, game: 'poe2', player: 'X', own: false }], 'poe1', 'K')
  assert.deepEqual(rows.map(r => [r.label, r.players.map(p => p.player)]), [['Mageblood', ['Bo', 'Al']], ['Divine Orb', ['Bo']]])
  assert.equal(m.watchLineText({ dir: 'below', value: 150, unit: 'div' }), 'below 150 div')
})
