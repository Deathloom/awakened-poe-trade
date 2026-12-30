// Deathloom fork (new-player guides, 29 Dec 2026): Learn → Tips and guides (guides.ts) and
// the "guides" part of the Learn data files
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const GD = await import('./.build/learn-guides.mjs')
const L = await import('./.build/learn-data.mjs')
const SH = await import('./.build/start-here.mjs')
const TABS = await import('./.build/desktop-tabs.mjs')

const file = game => JSON.parse(readFileSync(new URL(`../renderer/public/data/learn/learn-${game}.json`, import.meta.url), 'utf8'))
const data = { poe1: file('poe1'), poe2: file('poe2') }

test('both files: every guide is kept whole, ids unique, each stage has guides', () => {
  for (const game of ['poe1', 'poe2']) {
    assert.ok(L.isLearnData(data[game], game), `${game} still a valid Learn file`)
    const raw = data[game].guides
    const clean = GD.cleanGuides(raw)
    assert.equal(clean.length, raw.length, `${game}: no guide dropped by the checks`)
    assert.deepEqual(clean, raw, `${game}: nothing trimmed from a guide`)
    assert.ok(clean.length >= 10, `${game}: about a dozen guides`)
    assert.equal(new Set(clean.map(g => g.id)).size, clean.length)
    assert.deepEqual(GD.guidesByStage(clean).map(s => s.id), ['start', 'campaign', 'endgame', 'money', 'always'], game)
  }
})

test('every Start here step has a guide with tips, for both games', () => {
  for (const game of ['poe1', 'poe2']) {
    const guides = GD.cleanGuides(data[game].guides)
    const stepIds = new Set(SH.startSteps(game).map(s => s.id))
    for (const s of SH.startSteps(game)) {
      const g = GD.guideForStep(guides, s.id)
      assert.ok(g, `${game}: step ${s.id} has a guide`)
      assert.ok(GD.previewTips(g, 3).length === 3, `${game}: ${g.id} has at least 3 tips`)
    }
    // a guide only names real steps
    for (const g of guides) for (const id of g.steps ?? []) assert.ok(stepIds.has(id), `${game} ${g.id}: step ${id}`)
  }
})

test('every "Where Orbhoarder helps" button opens a real place for that game', () => {
  for (const game of ['poe1', 'poe2']) {
    for (const g of GD.cleanGuides(data[game].guides)) {
      for (const h of g.helps ?? []) {
        if (h.go.startsWith('settings/')) continue
        const [view, sub] = h.go.split('/')
        const t = TABS.allSubTabs(view).find(x => x.id === sub)
        assert.ok(t, `${game} ${g.id}: ${h.go}`)
        if (game === 'poe2') assert.ok(!t.poe1Only, `${game} ${g.id}: ${h.go} is PoE1 only`)
      }
    }
  }
})

test('each game says its own things', () => {
  const text = game => JSON.stringify(data[game].guides)
  assert.match(text('poe1'), /Kitava/); assert.doesNotMatch(text('poe2'), /Kitava/)
  assert.match(text('poe2'), /dodge roll/); assert.match(text('poe2'), /Spirit/)
  assert.match(text('poe2'), /waystone/i); assert.doesNotMatch(text('poe2'), /Labyrinth/)
  assert.match(text('poe1'), /Chaos Orbs are small change/); assert.match(text('poe2'), /Exalted Orbs are small change/)
  // 3.29: white sockets; the old "colour must match" text is gone from PoE1
  assert.doesNotMatch(JSON.stringify(data.poe1), /colour must match/)
})

test('cleanGuides: a broken guide or part is left out, never the whole list', () => {
  const good = { id: 'a', title: 'A', sum: 'Sum', stage: 'start', parts: [{ tips: ['one'] }] }
  assert.deepEqual(GD.cleanGuides(null), [])
  assert.deepEqual(GD.cleanGuides('x'), [])
  const out = GD.cleanGuides([
    good,
    { ...good, id: 'b', stage: 'nowhere' },
    { ...good, id: 'c', parts: [] },
    { ...good, id: 'd', parts: [{ h: 'only a heading' }, { p: 'text' }], helps: [{ label: 'ok', go: 'learn/start' }, { label: 'bad', go: 'https://example.com' }], steps: ['league', 7] },
    { ...good, title: 'duplicate id' },
    { ...good, id: 'e', sum: 'x'.repeat(201) }
  ])
  assert.deepEqual(out.map(g => g.id), ['a', 'd'])
  assert.deepEqual(out[1].parts, [{ p: 'text' }])
  assert.deepEqual(out[1].helps, [{ label: 'ok', go: 'learn/start' }])
  assert.deepEqual(out[1].steps, ['league'])
})

test('search, step lookup, preview and the next unread guide', () => {
  const guides = GD.cleanGuides(data.poe1.guides)
  assert.ok(GD.searchGuides(guides, 'bandits').some(g => g.id === 'campaign'), 'tips are searched')
  assert.ok(GD.searchGuides(guides, 'TRADE WINDOW').some(g => g.id === 'trading'), 'case ignored, all words')
  assert.deepEqual(GD.searchGuides(guides, 'zzzz'), [])
  assert.equal(GD.searchGuides(guides, '  ').length, guides.length)
  assert.equal(GD.guideForStep(guides, 'maps').id, 'first-maps')
  assert.equal(GD.guideForStep(guides, 'nope'), undefined)
  assert.deepEqual(GD.previewTips(undefined), [])
  assert.equal(GD.previewTips(guides[0], 2).length, 2)
  assert.equal(GD.nextUnreadGuide(guides, new Set()).id, 'first-hour')
  assert.equal(GD.nextUnreadGuide(guides, new Set(['first-hour', 'starter-build'])).stage, 'campaign')
  assert.equal(GD.nextUnreadGuide(guides, new Set(guides.map(g => g.id))), undefined)
})

test('what to do next: Start here first, then the next unread guide, then lessons', async () => {
  const N = await import('./.build/next-step.mjs')
  const guides = GD.cleanGuides(data.poe2.guides)
  const open = [{ id: 'a', label: 'A', how: 'do a', go: 'build/get', done: false }]
  const done = [{ id: 'a', label: 'A', how: 'do a', done: true }]
  const lessons = [{ id: 'l1', title: 'L1', sum: 's', parts: [{ p: 'x' }] }]
  assert.equal(N.whatNext(open, lessons, new Set(), guides, new Set()).label, 'A')
  const g = N.whatNext(done, lessons, new Set(), guides, new Set())
  assert.equal(g.go, 'learn/tips'); assert.equal(g.label, 'Read "Your first hour"')
  assert.equal(N.whatNext(done, lessons, new Set(), guides, new Set(guides.map(x => x.id))).go, 'learn/basics')
  // older callers (no guides) are unchanged
  assert.equal(N.whatNext(done, lessons, new Set()).go, 'learn/basics')
})

test('guide share text (I5): plain lines with the game, under Discord\'s limit, cut at a whole line', () => {
  const g = { title: 'Your first hour', sum: 'What to do first.', parts: [{ h: 'Before you press Play', tips: ['Play the current league.', 'Pick a starter.'] }, { p: 'Some text.' }] }
  const t = GD.guideShareText(g, 'poe2')
  assert.equal(t.split('\n')[0], '**Your first hour** (PoE2)')
  assert.match(t, /\n__Before you press Play__\n- Play the current league\.\n- Pick a starter\./)
  assert.match(t, /From the Orbhoarder app, Learn → Tips and guides$/)
  const long = { ...g, parts: [{ tips: [...Array(200)].map((_, i) => `Tip number ${i} with some words in it.`) }] }
  const c = GD.guideShareText(long, 'poe1')
  assert.ok(c.length <= 1900)
  assert.match(c.split('\n').at(-1), /^- Tip number \d+ with some words in it\.$/)
  for (const game of ['poe1', 'poe2']) for (const guide of GD.cleanGuides(data[game].guides)) assert.ok(GD.guideShareText(guide, game).length <= 1900, guide.id)
})
