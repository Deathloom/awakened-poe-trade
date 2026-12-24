// Deathloom fork (new-player mode, 22 Dec 2026): Learn's data files, glossary search,
// the words the guide underlines, and the daily refresh rules
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const L = await import('./.build/learn-data.mjs')
const R = await import('./.build/learn-refresh.mjs')
const G = await import('./.build/glossary.mjs')

const file = game => JSON.parse(readFileSync(new URL(`../renderer/public/data/learn/learn-${game}.json`, import.meta.url), 'utf8'))
const data = { poe1: file('poe1'), poe2: file('poe2') }

test('both data files pass the checks, for their own game only', () => {
  for (const game of ['poe1', 'poe2']) {
    assert.ok(L.isLearnData(data[game], game), game)
    assert.ok(!L.isLearnData(data[game], game === 'poe1' ? 'poe2' : 'poe1'), 'wrong game refused')
    assert.ok(R.looksLikeLearn(data[game], game))
    assert.ok(data[game].glossary.length >= 120, `${game}: about 140 words`)
  }
  assert.ok(!L.isLearnData({ ...data.poe1, glossary: [{ term: 'x' }] }, 'poe1'), 'a word with no meaning is refused')
  assert.ok(!L.isLearnData({ ...data.poe1, v: 2 }, 'poe1'))
})

test('each game has its own words; names are unique and meanings short', () => {
  const t1 = new Set(data.poe1.glossary.map(t => t.term))
  const t2 = new Set(data.poe2.glossary.map(t => t.term))
  for (const w of ['Spirit', 'Uncut gem', 'Weapon set', 'Rune', 'Trials of the Sekhemas']) { assert.ok(t2.has(w), w); assert.ok(!t1.has(w), `${w} not in PoE1`) }
  for (const w of ['Labyrinth', 'Link', 'Bandits', 'Orb of Scouring', 'Scarab']) { assert.ok(t1.has(w), w); assert.ok(!t2.has(w), `${w} not in PoE2`) }
  for (const game of ['poe1', 'poe2']) {
    const names = data[game].glossary.flatMap(t => [t.term, ...(t.also ?? [])].map(n => n.toLowerCase()))
    assert.equal(new Set(names).size, names.length, `${game}: a name means one thing`)
    for (const t of data[game].glossary) assert.ok(t.meaning.length > 10 && t.meaning.length < 240, t.term)
  }
  const chaos1 = data.poe1.glossary.find(t => t.term === 'Chaos Orb').meaning
  const chaos2 = data.poe2.glossary.find(t => t.term === 'Chaos Orb').meaning
  assert.match(chaos1, /all modifiers/); assert.match(chaos2, /one modifier/)
})

test('search puts name matches first, then meanings', () => {
  const g = data.poe1.glossary
  assert.equal(L.searchGlossary(g, 'res')[0].term, 'Resistances', 'short name "res" is an exact hit')
  assert.equal(L.searchGlossary(g, 'chaos orb')[0].term, 'Chaos Orb')
  assert.ok(L.searchGlossary(g, 'jewellers').some(t => t.term === "Jeweller's Orb"), 'apostrophes ignored')
  assert.ok(L.searchGlossary(g, 'teleport').some(t => t.term === 'Waypoint'), 'meaning search')
  assert.equal(L.searchGlossary(g, '').length, g.length)
  assert.deepEqual(L.searchGlossary(g, 'zzzz'), [])
})

test('everyday words stay plain; game words get underlined once per line', () => {
  const u = L.underlineTerms(data.poe1.glossary)
  assert.ok(!u.some(t => ['Life', 'Map', 'Act', 'Block', 'Build'].includes(t.term)))
  const line = 'Take the waypoint, cap your resistances with a Chaos Orb roll, then talk to Kitava. Resistances again.'
  const parts = G.glossaryParts(line, u)
  assert.equal(parts.map(p => p.text).join(''), line)
  assert.deepEqual(parts.filter(p => p.meaning).map(p => p.term), ['Resistances', 'Chaos Orb', 'Kitava'])
  // the compiled list is reused, not rebuilt (same answer twice)
  assert.deepEqual(G.glossaryParts(line, u), parts)
})

test('100 ideas #53: mod lines on the price card match game words whatever the case', () => {
  const u = L.underlineTerms(data.poe1.glossary)
  const mod = '+# to maximum Energy Shield and #% increased Attack Speed'
  const parts = G.glossaryParts(mod, u, { ignoreCase: true })
  assert.equal(parts.map(p => p.text).join(''), mod)
  assert.deepEqual(parts.filter(p => p.meaning).map(p => p.term), ['Energy shield', 'Attack speed'])
  assert.deepEqual(parts.find(p => p.meaning).text, 'Energy Shield', 'the card keeps the mod\'s own spelling')
  // guide lines stay case-sensitive, so a sentence's "Energy Shield" is not matched there
  assert.equal(G.glossaryParts(mod, u).filter(p => p.meaning).length, 0)
  assert.deepEqual(G.glossaryParts('#% to Chaos Resistance', u, { ignoreCase: true }).filter(p => p.meaning).map(p => p.term), ['Chaos resistance'])
})

test('refresh: right branch per build, newer revision wins', () => {
  assert.match(R.learnDataUrl('1.0.113-beta.4', 'poe2'), /\/dev\/renderer\/public\/data\/learn\/learn-poe2\.json$/)
  assert.match(R.learnDataUrl('1.0.113', 'poe1'), /\/master\/renderer\/public\/data\/learn\/learn-poe1\.json$/)
  assert.ok(R.keepLearn(2, 1)); assert.ok(R.keepLearn(1, 1)); assert.ok(!R.keepLearn(1, 2)); assert.ok(R.keepLearn(1, undefined))
  assert.ok(!R.looksLikeLearn({ ...data.poe1, glossary: [] }, 'poe1'), 'an emptied file is never kept')
  assert.ok(L.newerLearn({ rev: 3 }, { rev: 2 })); assert.ok(!L.newerLearn({ rev: 1 }, { rev: 2 })); assert.ok(!L.newerLearn(null, { rev: 1 }))
})

const LS = await import('./.build/lessons.mjs')

test('Game basics: 12 lessons per game, same order, game words where they differ', () => {
  for (const game of ['poe1', 'poe2']) {
    const ls = data[game].lessons
    assert.equal(ls.length, 12, game)
    assert.equal(new Set(ls.map(l => l.id)).size, 12)
    for (const l of ls) {
      assert.ok(l.parts.length >= 2 && l.parts.every(p => p.p.length > 40 && p.p.length < 700), `${game} ${l.id}`)
      assert.ok(l.wiki, `${game} ${l.id}: wiki link`)
      for (const h of l.helps ?? []) assert.match(h.go, /^(settings\/[a-z]+|[a-z]+\/[a-z]+)$/, `${l.id} ${h.go}`)
    }
  }
  assert.deepEqual(data.poe1.lessons.map(l => l.id), data.poe2.lessons.map(l => l.id))
  const text = game => data[game].lessons.flatMap(l => l.parts.map(p => p.p)).join(' ')
  assert.match(text('poe2'), /Spirit/); assert.doesNotMatch(text('poe2'), /six-link|Labyrinth/)
  assert.match(text('poe1'), /Labyrinth/); assert.doesNotMatch(text('poe1'), /Uncut|waystone/i)
})

test('lessons: read ticks, wiki search link, out-of-date check', () => {
  assert.deepEqual([...LS.parseRead('["skills","x"]')], ['skills', 'x'])
  assert.equal(LS.parseRead('nonsense').size, 0)
  assert.deepEqual(LS.markRead(new Set(['a']), 'b'), ['a', 'b'])
  assert.deepEqual(LS.markRead(new Set(['a', 'b']), 'a', false), ['b'])
  assert.equal(LS.wikiUrl('poe2', 'Item filter'), 'https://www.poe2wiki.net/index.php?search=Item%20filter')
  assert.match(LS.wikiUrl('poe1', 'Atlas'), /^https:\/\/www\.poewiki\.net\//)
  assert.ok(LS.mayBeStale('3.30', '3.31.0 Patch Notes'))
  assert.ok(!LS.mayBeStale('3.30', '3.30.1b Hotfix'))
  assert.ok(LS.mayBeStale('1.0.0c', 'Path of Exile 2 1.1.0 Patch Notes'))
  assert.ok(!LS.mayBeStale('1.0.0c', 'Hotfix 6'))
  assert.ok(!LS.mayBeStale('3.30', undefined))
})

const T = await import('./.build/tours.mjs')
const TABS = await import('./.build/desktop-tabs.mjs')

test('tours: five per game, every step opens a real place and rings a real sub-tab', () => {
  for (const game of ['poe1', 'poe2']) {
    const list = T.tourList(game, { priceKey: 'Ctrl + D', overlayKey: 'Shift + Space' })
    assert.deepEqual(list.map(t => t.id), ['window', 'price', 'build', 'levelling', 'trading'])
    for (const t of list.slice(1)) {
      assert.ok(t.steps.length >= 3, t.id)
      assert.ok(t.steps.some(s => s.wait), `${t.id} has a do-it step`)
      for (const s of t.steps) {
        if (s.go) {
          const [view, sub] = s.go.split('/')
          assert.ok(TABS.allSubTabs(view).some(x => x.id === sub), `${game} ${t.id}: ${s.go}`)
        }
        if (s.target) {
          const [view, sub] = s.target.split('-')
          assert.ok(TABS.allSubTabs(view).some(x => x.id === sub), `${game} ${t.id}: target ${s.target}`)
        }
      }
    }
    assert.match(list[1].steps[0].body, /Ctrl \+ D/)
  }
})

test('tours: a waiting step ticks only when its number goes up', () => {
  const a = { priceChecks: 3, buildLoaded: 0, trades: 1, charLevel: 5 }
  assert.ok(!T.waitDone('priceChecks', a, { ...a }))
  assert.ok(T.waitDone('priceChecks', a, { ...a, priceChecks: 4 }))
  assert.ok(!T.waitDone('trades', a, { ...a, priceChecks: 9 }))
  assert.ok(T.waitDone(undefined, a, a), 'a plain step is always done')
  assert.deepEqual([...T.parseDone('["price"]')], ['price'])
  assert.equal(T.parseDone('{').size, 0)
})

const C = await import('./.build/coach.mjs')

test('coaching cards: the right tip for the moment, once, per game', () => {
  const none = new Set()
  assert.equal(C.coachFor({ type: 'level', char: 'Me', cls: 'Witch', level: 2 }, 'poe1', none, 'Me').id, 'passive')
  assert.equal(C.coachFor({ type: 'level', char: 'Me', cls: 'Witch', level: 5 }, 'poe1', none, 'Me').id, 'supports')
  assert.equal(C.coachFor({ type: 'level', char: 'Friend', cls: 'Witch', level: 2 }, 'poe1', none, 'Me'), null, 'not for someone else')
  assert.equal(C.coachFor({ type: 'level', char: 'Me', cls: 'Witch', level: 2 }, 'poe1', new Set(['passive']), 'Me'), null, 'shown once')
  // support gems differ per game
  assert.match(C.coachFor({ type: 'level', char: 'Me', cls: 'Monk', level: 4 }, 'poe2', none, 'Me').text, /Uncut Support/)
  assert.match(C.coachFor({ type: 'level', char: 'Me', cls: 'Witch', level: 4 }, 'poe1', none, 'Me').text, /linked/)
  // resistance drop: PoE1 Kitava, PoE2 from act 2 (numbers from act-gaps)
  assert.match(C.coachFor({ type: 'kitava', which: 'cruel' }, 'poe1', none, 'Me').text, /by 30%/)
  assert.equal(C.coachFor({ type: 'kitava', which: 'cruel' }, 'poe2', none, 'Me'), null)
  assert.match(C.coachFor({ type: 'area', level: 20, code: '1_2_1' }, 'poe2', none, 'Me').text, /by 10%/)
  assert.equal(C.coachFor({ type: 'area', level: 2, code: '1_1_1' }, 'poe2', none, 'Me'), null, 'act 1: no penalty')
  assert.equal(C.coachFor({ type: 'area', level: 2, code: '1_2_1' }, 'poe1', none, 'Me'), null, 'PoE1 penalty comes from Kitava, not the act')
  assert.match(C.coachFor({ type: 'area', level: 68, code: 'MapWorldsStrand' }, 'poe2', none, 'Me').title, /waystone/)
  assert.equal(C.coachFor({ type: 'area', level: 68, code: 'MapHideoutFelled' }, 'poe1', none, 'Me'), null, 'a hideout is no map')
  assert.equal(C.coachFor({ type: 'trialDone' }, 'poe1', none, 'Me').id, 'trial')
  assert.equal(C.coachFor({ type: 'death', char: 'Me' }, 'poe1', none, 'Me').id, 'death')
  // review 22 Dec 2026: PoE1 takes XP from act 6 on, PoE2 only in the endgame
  assert.match(C.coachFor({ type: 'death', char: 'Me' }, 'poe1', none, 'Me').text, /from act 6 on/)
  assert.match(C.coachFor({ type: 'death', char: 'Me' }, 'poe2', none, 'Me').text, /in the endgame you lose some XP/)
  assert.equal(C.coachFor({ type: 'trade', direction: 'from', char: 'x', item: 'y', price: '1 chaos', league: 'L', bulk: false }, 'poe1', none, 'Me').id, 'whisper')
  assert.equal(C.coachFor({ type: 'trade', direction: 'to', char: 'x', item: 'y', price: '1 chaos', league: 'L', bulk: false }, 'poe1', none, 'Me'), null)
  assert.deepEqual([...C.parseSeen('["map"]')], ['map'])
})

test('100 ideas: glossary in Jump to anything, words looked up, lesson search, league words', async () => {
  const P = await import('./.build/palette-data.mjs')
  const src = { trades: [], strategies: [], mapNotes: [], alerts: [], glossary: data.poe1.glossary }
  const hits = P.dataEntries(src, 'wicker')
  assert.equal(hits[0].label, 'Wickerman'); assert.equal(hits[0].go, 'learn/glossary')
  assert.equal(P.dataEntries({ ...src, glossary: undefined }, 'wicker').length, 0)
  assert.deepEqual(L.pushLooked(['a', 'b'], 'b'), ['b', 'a'])
  assert.equal(L.pushLooked(Array.from({ length: 40 }, (_, i) => String(i)), 'x').length, 30)
  assert.deepEqual(L.parseLooked('{'), [])
  const r = LS.searchLessons(data.poe1.lessons, 'resistance cap')
  assert.ok(r.some(x => x.lesson.id === 'defence') && r[0].line.length > 0)
  assert.equal(LS.searchLessons(data.poe1.lessons, '').length, 12)
  assert.equal(LS.searchLessons(data.poe1.lessons, 'zzzz').length, 0)
  const league2 = data.poe2.glossary.filter(t => t.topic === 'league').map(t => t.term)
  assert.ok(league2.includes('Forgemark') && !data.poe1.glossary.some(t => t.term === 'Forgemark'))
  assert.ok(data.poe1.glossary.some(t => t.term === 'Wickerman' && t.topic === 'league'))
  assert.ok(data.poe1.lessons.find(l => l.id === 'endgame').helps.some(h => h.go === 'league/mechanics'))
})

test('100 ideas #25, #31: first map of the session card, filter reminder once per league', () => {
  const area = (code) => ({ type: 'area', level: 80, code })
  const empty = C.parseMapCheck(null)
  assert.deepEqual(empty, { session: 0, filterLeague: '' })
  const r = C.mapCheckFor(area('MapWorldsStrand'), 'poe1', empty, 1000, 'Keepers')
  assert.equal(r.tip.id, 'mapcheck'); assert.match(r.tip.text, /stricter loot filter/); assert.match(r.tip.foot, /Once per play session/)
  assert.deepEqual(r.state, { session: 1000, filterLeague: 'Keepers' })
  assert.equal(C.mapCheckFor(area('MapWorldsDunes'), 'poe1', r.state, 1000, 'Keepers'), null, 'once per session')
  const next = C.mapCheckFor(area('MapWorldsDunes'), 'poe1', r.state, 2000, 'Keepers')
  assert.doesNotMatch(next.tip.text, /stricter loot filter/, 'the filter reminder once per league')
  assert.equal(C.mapCheckFor(area('1_1_town'), 'poe1', empty, 1000, 'Keepers'), null, 'only maps')
  assert.match(C.mapCheckFor(area('MapWorldsStrand'), 'poe2', empty, 5, '').tip.text, /charms/)
})
