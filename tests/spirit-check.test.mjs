// Deathloom fork (22 Dec ideas, #22): PoE2 Spirit check (spirit-check.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const s = await import('./.build/spirit-check.mjs')

const COSTS = { 'Herald of Ice': 30, Archmage: 100, 'Skeletal Warrior': [60, 44, 33, 27, 25], 'Wind Dancer': 30 }

test('the bundled cost list has the common Spirit skills', () => {
  assert.equal(s.SPIRIT_COSTS['Herald of Ice'], 30)
  assert.ok(Array.isArray(s.SPIRIT_COSTS['Skeletal Warrior']))
  assert.ok(Object.keys(s.SPIRIT_COSTS).length > 50)
})

test('costAt picks the gem level, clamped to the list', () => {
  assert.equal(s.costAt(30, 7), 30)
  assert.equal(s.costAt(COSTS['Skeletal Warrior'], 1), 60)
  assert.equal(s.costAt(COSTS['Skeletal Warrior'], 3), 33)
  assert.equal(s.costAt(COSTS['Skeletal Warrior'], 20), 25)
})

test('spiritSkills: enabled gems in enabled groups, dearest first', () => {
  const groups = [
    { enabled: true, gems: [{ name: 'Herald of Ice', level: 10, enabled: true }, { name: 'Fireball', enabled: true }] },
    { enabled: true, gems: [{ name: 'Skeletal Warrior', level: 2, enabled: true }] },
    { enabled: false, gems: [{ name: 'Archmage', enabled: true }] },
    { enabled: true, gems: [{ name: 'Wind Dancer', enabled: false }] }
  ]
  assert.deepEqual(s.spiritSkills(groups, COSTS).map(x => [x.name, x.cost]), [['Skeletal Warrior', 44], ['Herald of Ice', 30]])
  assert.deepEqual(s.spiritSkills(null, COSTS), [])
})

test('spiritState reads PoB totals; missing Spirit means no check', () => {
  assert.deepEqual(s.spiritState({ Spirit: 100, SpiritUnreserved: 26 }), { total: 100, free: 26, used: 74 })
  assert.deepEqual(s.spiritState({ Spirit: 60 }), { total: 60, free: 60, used: 0 })
  assert.equal(s.spiritState({ Life: 1 }), null)
})

test('fitOne: fits, or says what is missing and what to drop', () => {
  const skills = [{ name: 'Skeletal Warrior', cost: 44 }, { name: 'Herald of Ice', cost: 30 }]
  const st = { total: 100, free: 26, used: 74 }
  assert.deepEqual(s.fitOne(st, 20, skills), { cost: 20, fits: true, need: 0, drop: [] })
  const r = s.fitOne(st, 60, skills)
  assert.equal(r.fits, false)
  assert.equal(r.need, 34)
  assert.deepEqual(r.drop.map(x => x.name), ['Skeletal Warrior'])
  assert.deepEqual(s.fitOne(st, 100, skills).drop, [])
})

test('addable skills skip ones in the build; trade query asks for at least the missing Spirit', () => {
  assert.deepEqual(s.addableSkills([{ name: 'Archmage', cost: 100 }], COSTS), ['Herald of Ice', 'Skeletal Warrior', 'Wind Dancer'])
  const q = s.spiritTradeQuery(33.2)
  assert.equal(q.query.stats[0].type, 'count')
  assert.deepEqual(q.query.stats[0].filters.map(f => f.value.min), [34, 34])
  assert.deepEqual(q.sort, { price: 'asc' })
})

test('a PoE2 build saved without Spirit numbers (L1): no check, and the card says to save it in PoB', () => {
  assert.equal(s.spiritState(undefined), null)
  assert.equal(s.spiritState({}), null)
  const vue = readFileSync(new URL('../renderer/src/web/pob/SpiritCheck.vue', import.meta.url), 'utf8')
  assert.match(vue, /v-if="!state"[^>]*>[^<]*open and save it once in Path of Building/)
})
