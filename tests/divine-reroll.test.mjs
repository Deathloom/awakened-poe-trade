// Deathloom fork (Codex tools 1/3): Divine Orb re-roll odds.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/divine-reroll.mjs')

const RING = `Item Class: Rings
Rarity: Rare
Doom Loop
Two-Stone Ring
--------
Requirements:
Level: 68
--------
Item Level: 84
--------
{ Implicit Modifier — Elemental, Fire, Cold, Resistance }
+14(12-16)% to Fire and Cold Resistances (implicit)
--------
{ Prefix Modifier "Rotund" (Tier: 3) — Life }
+64(60-69) to maximum Life
{ Fractured Prefix Modifier "Glinting" (Tier: 2) — Damage, Physical, Attack }
Adds 5(4-6) to 9(8-10) Physical Damage to Attacks
{ Suffix Modifier "of the Rainbow" (Tier: 5) — Elemental, Fire, Cold, Lightning, Resistance }
+10(9-12)% to all Elemental Resistances
(Elemental Resistances are Fire, Cold and Lightning)
{ Master Crafted Suffix Modifier "of Craft" (Rank: 1) — Mana }
+0.4(0.2-0.4)% of Mana Regenerated per second
--------
Fractured Item`

test('divine: parses explicit mods, skips implicits, keeps fractured locked', () => {
  const item = m.parseRerollItem(RING)
  assert.equal(item.name, 'Doom Loop, Two-Stone Ring')
  assert.equal(item.blocked, undefined)
  assert.equal(item.mods.length, 4)
  const [life, phys, res, craft] = item.mods
  assert.deepEqual([life.kind, life.name, life.tier, life.locked], ['prefix', 'Rotund', 3, false])
  assert.equal(life.lines[0].text, '+64 to maximum Life')
  assert.deepEqual(life.lines[0].rolls, [{ value: 64, min: 60, max: 69, step: 1 }])
  assert.equal(phys.locked, true)
  assert.equal(phys.lines[0].rolls.length, 2)
  assert.equal(res.lines.length, 1, 'reminder text in brackets is skipped')
  assert.equal(craft.crafted, true)
  assert.equal(craft.lines[0].rolls[0].step, 0.1)
})

test('divine: corrupted / mirrored items are blocked', () => {
  assert.equal(m.parseRerollItem(RING + '\n--------\nCorrupted').blocked, 'corrupted')
  assert.equal(m.parseRerollItem(RING + '\n--------\nMirrored').blocked, 'mirrored')
})

test('divine: negative and unique ranges', () => {
  const l = m.parseRollLine('-10(-15--5)% to Chaos Resistance')
  assert.deepEqual(l.rolls[0], { value: -10, min: -15, max: -5, step: 1 })
  assert.equal(m.parseRollLine('+20 to Strength'), undefined)
  assert.equal(m.classifyModHeader('{ Unique Modifier — Life }').kind, 'unique')
  assert.equal(m.classifyModHeader('{ Corruption Implicit Modifier }'), null)
  assert.equal(m.classifyModHeader('{ Searing Exarch Implicit Modifier (Greater) }'), null)
})

test('divine: single roll chance', () => {
  const r = { value: 64, min: 60, max: 69, step: 1 }
  assert.equal(m.rollChance(r, 69, 'atLeast'), 0.1)
  assert.equal(m.rollChance(r, 65, 'atLeast'), 0.5)
  assert.equal(m.rollChance(r, 60, 'atLeast'), 1)
  assert.equal(m.rollChance(r, 61, 'atMost'), 0.2)
  assert.equal(m.rollChance(r, 70, 'atLeast'), 0)
  const d = { value: 0.3, min: 0.2, max: 0.4, step: 0.1 }
  assert.ok(Math.abs(m.rollChance(d, 0.4, 'atLeast') - 1 / 3) < 1e-9)
})

test('divine: two-value lines, each vs average', () => {
  const rolls = [{ value: 5, min: 4, max: 6, step: 1 }, { value: 9, min: 8, max: 10, step: 1 }]
  // each: 1/3 * 1/3
  assert.ok(Math.abs(m.lineChance(rolls, [6, 10], 'atLeast') - 1 / 9) < 1e-9)
  // average >= 7.5  <=> sum >= 15: (5,10)(6,9)(6,10) = 3 of 9
  assert.ok(Math.abs(m.lineChance(rolls, [7.5], 'atLeast', true) - 3 / 9) < 1e-9)
  const avg = m.averageRange(rolls)
  assert.deepEqual([avg.min, avg.max], [6, 8])
})

test('divine: all / any / at least N', () => {
  assert.ok(Math.abs(m.atLeastChance([0.5, 0.5], 2) - 0.25) < 1e-12)
  assert.ok(Math.abs(m.atLeastChance([0.5, 0.5], 1) - 0.75) < 1e-12)
  assert.ok(Math.abs(m.atLeastChance([0.5, 0.5, 0.5], 2) - 0.5) < 1e-12)
  assert.equal(m.atLeastChance([0.3], 0), 1)
  assert.equal(m.atLeastChance([0.3], 2), 0)
})

test('divine: tries and certainty', () => {
  assert.equal(m.averageTries(0.1), 10)
  assert.equal(m.averageTries(0), Infinity)
  // 1 - 0.9^n >= 0.9  -> n = 22
  assert.equal(m.triesFor(0.1, 0.9), 22)
  assert.equal(m.triesFor(1, 0.9), 1)
  assert.ok(Math.abs(m.chanceWith(0.1, 22) - (1 - Math.pow(0.9, 22))) < 1e-12)
  assert.equal(m.percentText(0.123456), '12.3 %')
  assert.equal(m.percentText(0.0123), '1.23 %')
  assert.equal(m.percentText(0.00042), '0.042 %')
  assert.equal(m.percentText(1), '100 %')
})
