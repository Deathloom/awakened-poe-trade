// Deathloom fork (PoE2 parity P3): PoE2 campaign guide, loot filter add-on from the
// PoE2 Shopping list, PoE2 cheat sheets.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const g = await import('./.build/poe2-guide.mjs')
const lf = await import('./.build/loot-filter.mjs')
const { POE2_SHEETS } = await import('./.build/sheets-poe2.mjs')
const route = JSON.parse(readFileSync(new URL('../renderer/src/web/companion/poe2-route.json', import.meta.url), 'utf8'))

test('PoE2 route: 1.0 acts 1-6, no interludes, every step goes somewhere known', () => {
  const acts = new Set(route.steps.map(s => s.act))
  for (const a of ['Act 1', 'Act 2', 'Act 3', 'Act 4', 'Act 5', 'Act 6']) assert.ok(acts.has(a), a)
  assert.ok(![...acts].some(a => /Interlude/.test(a)), 'no interludes in 1.0')
  // Exile UI's own notes about its guide aren't steps
  assert.ok(!JSON.stringify(route.steps).match(/semi-optimized|need confirmation|turned on in the settings/))
  assert.ok(!JSON.stringify(route.areas).includes('...'), 'no cut-short area names')
  assert.equal(route.steps[0].zone, 'g1_1')
  for (const mode of ['start', 'twink']) {
    const steps = g.stepsFor(route, mode)
    steps.slice(0, -1).forEach((s, i) => assert.ok(g.targetOf(s, mode), `${mode} step ${i} (${s.zone}) has a next zone`))
  }
  for (const s of route.steps) {
    assert.ok(route.areas[s.zone], s.zone)
    for (const l of s.lines) for (const p of l.parts) {
      if (typeof p === 'string') { assert.ok(!/\(img:|\(color:|areaid/.test(p), p); continue }
      assert.ok(['area', 'quest', 'icon', 'dir', 'mark'].includes(p.k), JSON.stringify(p))
      if (p.k === 'dir') assert.ok(p.v % 45 === 0 && p.v >= 0 && p.v < 360)
    }
  }
})

test('PoE2 guide moves on when Client.txt generates the next zone', () => {
  const steps = g.stepsFor(route, 'start')
  assert.equal(g.targetOf(steps[0], 'start'), 'g1_town')
  assert.equal(g.advance(steps, 0, 'G1_town', 'start'), 1)
  // a missed zone change (no town line seen): Clearfell from the riverbank moves past the town step
  assert.equal(g.targetOf(steps[1], 'start'), 'g1_2')
  assert.equal(g.advance(steps, 0, 'G1_2', 'start'), 2)
  // skipping zones: entering a zone far ahead jumps to its step, however far
  const far = steps.findIndex((s, i) => i > 10 && !/_town$/.test(s.zone) && steps.findIndex(t => t.zone === s.zone) === i)
  assert.ok(far > 10)
  assert.equal(g.advance(steps, 0, steps[far].zone.toUpperCase(), 'start'), far)
  // reordering: going back to a zone you skipped doesn't move the guide back
  assert.equal(g.advance(steps, far, steps[2].zone, 'start'), -1)
  // staying in (or re-entering) the current step's zone doesn't move it
  assert.equal(g.advance(steps, far, steps[far].zone, 'start'), -1)
  // the next act's town from an earlier act jumps there (skipped the rest of the act)
  const a2 = steps.findIndex(s => s.zone === 'g2_town')
  assert.ok(a2 > 0)
  assert.equal(g.advance(steps, 3, 'g2_town', 'start'), a2)
  // a town never jumps ahead within its own act: a later town target isn't matched from far back
  const later = steps.findIndex((s, i) => i > 3 && g.targetOf(s, 'start') === 'g1_town' && g.targetOf(steps[i - 1], 'start') !== 'g1_town')
  assert.ok(later > 3)
  assert.equal(g.advance(steps, later - 1, 'g1_town', 'start'), -1)
  assert.equal(g.advance(steps, later, 'g1_town', 'start'), later + 1)
  assert.equal(g.advance(steps, 0, 'MapBluff', 'start'), -1)
  assert.equal(g.advance(steps, steps.length - 1, 'g1_1', 'start'), -1)
  assert.equal(g.clampIndex('7', steps), 7)
  assert.equal(g.clampIndex('x', steps), 0)
  assert.equal(g.clampIndex(99999, steps), steps.length - 1)
  assert.deepEqual(g.parseOpts(null), { mode: 'start', optional: true })
  assert.deepEqual(g.parseOpts('{"mode":"twink","optional":false}'), { mode: 'twink', optional: false })
  assert.equal(g.levelHint({ name: 'x', level: ['2', '4'] }), 'suggested level 2 to 4')
  assert.equal(g.actStarts(steps)[0].index, 0)
})

test('PoE2 guide: twink runs drop league-start lines, optional switch hides optional lines', () => {
  const st = route.steps.find(s => s.lines.some(l => l.only === 'twink'))
  const start = g.linesFor(st, { mode: 'start', optional: true })
  const twink = g.linesFor(st, { mode: 'twink', optional: true })
  assert.ok(start.every(l => l.only !== 'twink'))
  assert.ok(twink.every(l => l.only !== 'start'))
  const opt = route.steps.find(s => s.lines.some(l => l.optional))
  assert.ok(g.linesFor(opt, { mode: 'start', optional: false }).every(l => !l.optional))
  assert.ok(g.stepsFor(route, 'twink').length < route.steps.length)
})

test('Loot filter add-on from the PoE2 Shopping list (P3)', () => {
  const w = lf.wantsFromBuyList([
    { ns: 'UNIQUE', name: 'Ab Aeterno', variant: 'Grand Cuisses' },
    { ns: 'UNIQUE', name: 'Some Flask' },
    { ns: 'UNIQUE', name: 'A Relic', variant: 'Relic' },
    { ns: 'ITEM', name: 'Divine Orb' },
    { ns: 'ITEM', name: 'Divine Orb' },
    { ns: 'GEM', name: 'Abiding Hex' }
  ], (n) => n === 'Some Flask' ? 'Ultimate Life Flask' : null)
  assert.deepEqual(w, { bases: ['Divine Orb', 'Abiding Hex'], uniqueBases: ['Grand Cuisses', 'Ultimate Life Flask'], gems: [] })
  const text = lf.addonBlocks(w, { source: 'NeverSink.filter', game: 'poe2' })
  assert.match(text, /what is on your Shopping list/)
  assert.match(text, /BaseType == "Grand Cuisses" "Ultimate Life Flask"/)
  assert.match(text, /# Orbhoarder: items on your Shopping list/)
  // PoE1 text unchanged
  const p1 = lf.addonBlocks({ bases: ['Vaal Regalia'], uniqueBases: [], gems: [] }, { source: 'NeverSink.filter', game: 'poe1' })
  assert.match(p1, /what your build still needs/)
  assert.match(p1, /# Orbhoarder: bases your build needs/)
})

test('PoE2 cheat sheets: own ids, filled in', () => {
  const ids = new Set()
  for (const s of POE2_SHEETS) {
    assert.ok(s.id.startsWith('p2-') && !ids.has(s.id), s.id)
    ids.add(s.id)
    assert.ok(s.label && s.intro && s.check && s.sections.length)
    for (const sec of s.sections) assert.ok(sec.title && sec.lines.length)
  }
  for (const id of ['p2-ritual', 'p2-breach', 'p2-delirium', 'p2-expedition', 'p2-abyss']) assert.ok(ids.has(id), id)
})
