// Deathloom fork (NeverSink tiers): the tier parser and the price check line.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ns = await import('./.build/neversink-tiers.mjs')

const FILTER = `#===
# VERSION:  9.0.1
#===
Show # %D9 $type->exoticbases $tier->t1 !apex_scurr
\tRarity Normal Magic Rare
\tBaseType == "Stygian Vise"
\tSetFontSize 45

Show # %D5 $type->crafting->generalgear $tier->t1_86 !crafting_t1
\tMirrored False
\tCorrupted False
\tItemLevel >= 86
\tRarity Normal Magic Rare
\tBaseType == "Hubris Circlet" "Vaal Regalia"

Show # %D3 $type->crafting->generalgear $tier->t3_84 !crafting_t2
\tItemLevel >= 84
\tRarity Normal Magic Rare
\tBaseType == "Hubris Circlet"

Show # $type->uniques $tier->exsynth !uniques_a
\tSynthesisedItem True
\tRarity Unique
\tBaseType == "Ring"

Show # $type->uniques $tier->t1 !apex_sunique
\tRarity Unique
\tBaseType == "Ring" "Prismatic Jewel"
\tPlayEffect Red

Show # $type->uniques $tier->multispecial !uniques_x
\tRarity Unique
\tBaseType == "Leather Belt"

Hide # $type->uniques $tier->hideable !uniques_c
\tRarity Unique
\tBaseType == "Iron Ring"

#Show # $type->uniques $tier->t2 !uniques_a
#\tRarity Unique
#\tBaseType == "Gold Ring"

Show # %H8 $type->currency $tier->t2divine !currency_a
\tClass == "Stackable Currency"
\tBaseType == "Divine Orb"

Show # $type->divination $tier->t1 !apex_sdiv
\tClass == "Divination Cards"
\tBaseType == "The Doctor"

Show # $type->fragments $tier->t2 !frag
\tClass == "Map Fragments" "Misc Map Items"
\tBaseType == "Fragment of the Hydra"
`

test('parses the plain tiers and skips special cases and comments', () => {
  const t = ns.parseNeverSink(FILTER, 'poe1')
  assert.equal(t.version, '9.0.1')
  assert.deepEqual(t.cats.unique.Ring, [[1, 't1']])
  assert.equal(t.cats.unique['Gold Ring'], undefined)
  const belt = t.cats.unique['Leather Belt']
  assert.equal(belt.length, 1)
  assert.equal(belt[0][0], 3)
  assert.equal(belt[0][3], 1)
  assert.deepEqual(t.cats.base['Hubris Circlet'], [[2, 't1_86', 86], [4, 't3_84', 84]])
  assert.deepEqual(t.cats.currency['Divine Orb'], [[2, 't2divine']])
  assert.deepEqual(t.cats.divination['The Doctor'], [[1, 't1']])
  assert.deepEqual(t.cats.fragment['Fragment of the Hydra'], [[2, 't2']])
  assert.ok(ns.isNsTable(JSON.parse(JSON.stringify(t)), 'poe1'))
  assert.ok(!ns.isNsTable(JSON.parse(JSON.stringify(t)), 'poe2'))
  assert.ok(!ns.looksComplete(t))
})

test('lookup: uniques by base, bases by item level, currency and fragments', () => {
  const t = ns.parseNeverSink(FILTER, 'poe1')
  const u = ns.lookupNs(t, { unique: true, base: 'Ring', category: 'gear' })
  assert.equal(u.worth, 'yes')
  assert.match(u.text, /^Unique base: top tier, worth picking up/)
  const m = ns.lookupNs(t, { unique: true, base: 'Leather Belt', category: 'gear' })
  assert.equal(m.multi, true)
  assert.match(m.text, /some uniques on this base are valuable/)
  assert.equal(ns.lookupNs(t, { unique: true, base: 'Iron Ring', category: 'gear' }).worth, 'no')
  assert.equal(ns.lookupNs(t, { unique: false, base: 'Hubris Circlet', category: 'gear', ilvl: 86 }).grade, 2)
  assert.equal(ns.lookupNs(t, { unique: false, base: 'Hubris Circlet', category: 'gear', ilvl: 85 }).grade, 4)
  assert.equal(ns.lookupNs(t, { unique: false, base: 'Hubris Circlet', category: 'gear', ilvl: 80 }), null)
  assert.match(ns.lookupNs(t, { unique: false, base: 'Hubris Circlet', category: 'gear', ilvl: 86 }).text, /item level 86\+/)
  assert.equal(ns.lookupNs(t, { unique: false, base: 'Divine Orb', category: 'currency' }).grade, 2)
  assert.equal(ns.lookupNs(t, { unique: false, base: 'Fragment of the Hydra', category: 'currency' }).grade, 2)
  assert.equal(ns.lookupNs(t, { unique: false, base: 'The Doctor', category: 'divination' }).grade, 1)
  assert.equal(ns.lookupNs(t, { unique: false, base: 'Nothing', category: 'currency' }), null)
  assert.equal(ns.lookupNs(null, { unique: true, base: 'Ring', category: 'gear' }), null)
})

test('bundled copies are complete for both games', () => {
  for (const [game, file] of [['poe1', 'renderer/public/data/neversink-tiers.json'], ['poe2', 'renderer/public/data/poe2/neversink-tiers.json']]) {
    const t = JSON.parse(readFileSync(join(root, file), 'utf8'))
    assert.ok(ns.isNsTable(t, game), file)
    assert.ok(ns.looksComplete(t), file)
  }
  assert.match(readFileSync(join(root, 'renderer/public/data/NEVERSINK-LICENSE.txt'), 'utf8'), /Copyright \(c\) \d{4} NeverSink/)
})
