// Deathloom fork (1 Jan 2027, 3 Dec list #22): boss fight card (renderer/src/web/cheats/boss-card.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { bossSheetForZone, bossSheet, bossesFor, parseBossNotes, notesFromText } = await import('./.build/boss-card.mjs')

test('arena names open that boss\'s card, per game', () => {
  assert.equal(bossSheetForZone("The Shaper's Realm", 'poe1'), 'boss:shaper')
  assert.equal(bossSheetForZone('  eye of the storm ', 'poe1'), 'boss:sirus')
  assert.equal(bossSheetForZone("The Shaper's Realm", 'poe2'), null)
  assert.equal(bossSheetForZone('Burning Monolith', 'poe2'), 'boss:p2-arbiter')
  assert.equal(bossSheetForZone('Lioneye\'s Watch', 'poe1'), null)
  assert.equal(bossSheetForZone(null, 'poe1'), null)
})

test('the card: Orbhoarder\'s notes, then your checklist', () => {
  const s = bossSheet('boss:sirus', 'poe1', { sirus: ['Flask up before phase 4'] })
  assert.match(s.label, /Sirus/)
  assert.equal(s.sections.length, 2)
  assert.ok(s.sections[0].lines.length > 0)
  assert.deepEqual(s.sections[1].lines, ['Flask up before phase 4'])
  assert.match(bossSheet('boss:shaper', 'poe1', {}).sections[1].lines[0], /add your own lines/)
  assert.equal(bossSheet('boss:nope', 'poe1', {}), null)
  assert.equal(bossSheet('delve', 'poe1', {}), null)
})

test('boss list without map tiers or ubers; notes kept tidy', () => {
  assert.ok(bossesFor('poe1').every(b => !b.uber && b.id !== 't16'))
  assert.ok(bossesFor('poe2').every(b => !b.uber && b.id !== 'p2-t15'))
  assert.deepEqual(notesFromText(' a \n\n b\r\n'), ['a', 'b'])
  assert.deepEqual(parseBossNotes('{"sirus":["x",3,"y"],"bad":"z"}'), { sirus: ['x', 'y'] })
  assert.deepEqual(parseBossNotes('not json'), {})
})
