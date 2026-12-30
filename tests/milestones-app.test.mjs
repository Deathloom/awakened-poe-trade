// Deathloom fork (30 Dec 2026, ideas A1–A8): milestones in the app and what a post sends
import { test } from 'node:test'
import assert from 'node:assert/strict'
const m = await import('./.build/milestones-app.mjs')
const { MILESTONES } = await import('../worker/src/v2/milestones.js')

const NOW = Date.UTC(2026, 11, 30)
const base = { game: 'poe1', league: 'Keepers', now: NOW, runs: [], runTags: {}, farmRuns: [], battles: [], version: '1.0.115' }

test('sharing is off by default and a broken store reads as empty', () => {
  const s = m.parseMilestoneStore(null)
  assert.equal(s.settings.share, false)
  assert.equal(s.settings.mode, 'ask')
  assert.deepEqual(m.parseMilestoneStore('{oops').earned, [])
  assert.equal(m.parseMilestoneStore(JSON.stringify({ settings: { share: 'yes' } })).settings.share, false)
})

test('every app milestone is one the login service accepts, for the same game', () => {
  for (const d of m.MILESTONE_DEFS) {
    assert.ok(MILESTONES[d.key], d.key)
    assert.equal(MILESTONES[d.key].game, d.game, d.key)
    assert.equal(MILESTONES[d.key].role, d.role, d.key)
  }
  assert.equal(m.MILESTONE_DEFS.length, Object.keys(MILESTONES).length)
})

test('levels count only from runs played in this game and league; maps only in this league', () => {
  const runs = [
    { id: 'w', level: 92, cls: 'Witch', endgame: true, updatedAt: NOW - 1000 },
    { id: 't', level: 100, cls: 'Templar', endgame: true, updatedAt: NOW - 60 * 24 * 3600e3 }
  ]
  // code review 30 Dec: only a run moving now gets the game and league in use; old runs stay untagged
  const runTags = m.tagRuns({}, runs, 'poe1', 'Keepers', NOW)
  assert.deepEqual(runTags, { w: 'poe1|Keepers' })
  assert.equal(m.tagRuns(runTags, runs, 'poe2', 'Dawn', NOW), runTags, 'a run keeps its first tag')
  assert.deepEqual(m.milestonesNow({ ...base, game: 'poe2', league: 'Dawn', runs, runTags }).map(x => x.key), [], 'a PoE1 run never counts for PoE2')
  const farmRuns = [...Array(120)].map(() => ({ league: 'Keepers', at: NOW })).concat([...Array(500)].map(() => ({ league: 'Old', at: NOW })))
  const keys = m.milestonesNow({ ...base, runs, runTags, farmRuns }).map(x => x.key)
  assert.deepEqual(keys, ['level-50', 'level-75', 'level-90', 'campaign-done', 'maps-100'])
  assert.deepEqual(m.milestonesNow({ ...base, league: '', runs, runTags, farmRuns }), [])
})

test('Conquerors battles only on PoE2; test builds earn tester', () => {
  const battles = [...Array(12)].map(() => ({ start: NOW - 1000 }))
  assert.deepEqual(m.milestonesNow({ ...base, battles }).map(x => x.key), [])
  assert.deepEqual(m.milestonesNow({ ...base, game: 'poe2', battles }).map(x => x.key), ['battles-10'])
  assert.deepEqual(m.milestonesNow({ ...base, version: '1.0.115-beta.1' }).map(x => x.key), ['tester'])
})

test('nothing waits to post until sharing is on; unticked and sent ones never do', () => {
  let s = m.parseMilestoneStore(null)
  s = m.recordEarned(s, [{ key: 'level-50', cls: 'Witch' }, { key: 'maps-100' }], 'poe1', 'Keepers', NOW)
  assert.equal(m.recordEarned(s, [{ key: 'level-50' }], 'poe1', 'Keepers', NOW + 1), s)
  assert.equal(m.waitingToPost(s).length, 0)
  s = { ...s, settings: { ...s.settings, share: true, off: ['maps-100'] } }
  assert.deepEqual(m.waitingToPost(s).map(e => e.key), ['level-50'])
  s = m.markSent(s, s.earned[0])
  assert.deepEqual(m.waitingToPost(s), [])
})

test('a post sends no class or name unless chosen, and only roles that exist', () => {
  const e = { key: 'level-100', game: 'poe2', league: 'Dawn', cls: 'Monk', at: NOW }
  const off = m.parseMilestoneStore(null).settings
  assert.deepEqual(m.milestonePayload(e, off, true), { key: 'level-100', game: 'poe2', league: 'Dawn', cls: undefined, name: undefined, role: true })
  const on = { ...off, showClass: true, name: ' Gerry ' }
  assert.deepEqual(m.milestonePayload(e, on, false), { key: 'level-100', game: 'poe2', league: 'Dawn', cls: 'Monk', name: 'Gerry', role: false })
  assert.equal(m.milestonePayload({ ...e, key: 'level-50' }, off, true).role, false)
  assert.equal(m.previewLine(e, off), 'A player: reached level 100 · PoE2, Dawn')
  assert.equal(m.previewLine(e, on), 'Gerry (Monk): reached level 100 · PoE2, Dawn')
})

test('Share to #drops (A4): off by default, value bands only, plain names, your line', () => {
  const off = m.parseMilestoneStore(null).settings
  assert.equal(off.drops, false)
  assert.equal(off.dropsMin, 5)
  assert.equal(m.dropBand(0.5), null)
  assert.equal(m.dropBand(1), '1-5')
  assert.equal(m.dropBand(19.9), '5-20')
  assert.equal(m.dropBand(250), '100+')
  const on = { ...off, share: true, drops: true }
  assert.equal(m.canShareDrop(off, 'Mageblood', 300), false)
  assert.equal(m.canShareDrop({ ...off, drops: true }, 'Mageblood', 300), false, 'needs sharing on too')
  assert.equal(m.canShareDrop(on, 'Mageblood', 300), true)
  assert.equal(m.canShareDrop(on, 'Mageblood', 4), false, 'under your line')
  assert.equal(m.canShareDrop(on, 'Weird://name', 300), false)
  assert.equal(m.parseMilestoneStore(JSON.stringify({ settings: { dropsMin: 99999 } })).settings.dropsMin, 5)
})

test('30 Dec: Post as starts as the Discord name until the player sets it', () => {
  const s = m.parseMilestoneStore(null).settings
  assert.equal(s.nameSet, false)
  assert.equal(m.nameFromDiscord(s, 'Deathloom').name, 'Deathloom')
  assert.equal(m.nameFromDiscord({ ...s, nameSet: true }, 'Deathloom'), null, 'typed or cleared: left alone')
  assert.equal(m.nameFromDiscord(s, 'bad<name>'), null)
  assert.equal(m.nameFromDiscord(s, undefined), null)
  assert.equal(m.parseMilestoneStore(JSON.stringify({ settings: { name: 'Bob' } })).settings.nameSet, true, 'a name saved earlier counts as typed')
})
