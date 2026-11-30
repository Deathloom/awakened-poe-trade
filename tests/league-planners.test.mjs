// Deathloom fork (Q12–Q14): 3.30 league planners (Viscera, Temple, Wombgifts).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const viscera = await import('./.build/viscera.mjs')
const VISCERA = JSON.parse(readFileSync(join(root, 'renderer/src/web/money/viscera-data.json'), 'utf8'))

test('viscera data: every entry has a slot, tier, boss and mods', () => {
  assert.ok(VISCERA.length > 400)
  for (const v of VISCERA) {
    assert.ok(['head', 'body', 'arm', 'leg'].includes(v.slot), v.name)
    assert.ok([1, 2, 3].includes(v.tier), v.name)
    assert.ok(v.boss && v.base && v.mods.length, v.name)
  }
  const lesser = VISCERA.find(v => v.name === 'Lesser Scorched Arm')
  assert.equal(lesser.tier, 1)
  assert.equal(lesser.slot, 'arm')
})

test('viscera: browse filters by slot and words, cheapest first', () => {
  const prices = viscera.priceIndex([
    { category: 'viscera', name: 'Scorched Arm', chaos: 5 },
    { category: 'viscera', name: 'Lesser Scorched Arm', chaos: 2 },
    { category: 'viscera', name: 'Lesser Scorched Arm', chaos: 3 },
    { category: 'currency', name: 'Greater Scorched Arm', chaos: 1 }
  ])
  const priceOf = n => prices.get(n) ?? null
  assert.equal(priceOf('Lesser Scorched Arm'), 2)
  assert.equal(priceOf('Greater Scorched Arm'), null)
  const rows = viscera.browse(VISCERA, 'arm', 'ignite', priceOf)
  assert.deepEqual(rows.slice(0, 2).map(r => r.name), ['Lesser Scorched Arm', 'Scorched Arm'])
  assert.ok(rows.every(r => r.slot === 'arm'))
  assert.equal(viscera.browse(VISCERA, 'head', 'ignite fire fury', priceOf).length, 0)
})

test('viscera: plan steps say buy, farm or unknown and add up', () => {
  const priceOf = n => ({ 'Scorched Arm': 5, 'Lesser Scorched Arm': 2 })[n] ?? null
  const steps = viscera.planSteps([
    { slot: 'Arm', name: 'Scorched Arm' },
    { slot: 'Head', name: 'Greater Severed Rhoa Head' },
    { slot: 'Leg', name: 'Not A Viscera' },
    { slot: 'Weapon 1', name: 'Scorched Arm' }
  ], VISCERA, priceOf)
  assert.deepEqual(steps.map(s => s.how), ['buy', 'farm', 'unknown'])
  assert.equal(steps[0].others[0].name, 'Lesser Scorched Arm')
  assert.deepEqual(viscera.planCost(steps), { chaos: 5, unpriced: 2 })
})

const temple = await import('./.build/temple.mjs')
const ATZOATL = readFileSync(join(root, 'renderer/src/web/price-check/filters/pseudo/atzoatl-rules.ts'), 'utf8')

test('temple: every room name is a trade-site "Has Room" stat', () => {
  for (const l of temple.ROOM_LINES) {
    l.names.forEach((n, i) => {
      const esc = n.replace(/'/g, "\\'")
      assert.ok(ATZOATL.includes(`Has Room: ${esc} (Tier ${i + 1})`), n)
    })
  }
})

test('temple: upgrade order puts the best room closest to tier 3 first', () => {
  const order = temple.upgradeOrder({ packs: 2, corruption: 1, gems: 2, explosives: 1, currency: 3, items: 1 })
  assert.deepEqual(order.map(s => s.line.id), ['gems', 'corruption', 'packs', 'items', 'explosives'])
  assert.equal(order[0].next, 'Doryani\'s Institute')
  assert.deepEqual(temple.missingGoodRooms({ corruption: 1, gems: 3, sacrifice: 2, currency: 1, maps: 1 }).map(l => l.id), ['timeless'])
})

test('temple: plan load ignores junk', () => {
  globalThis.localStorage = { s: {}, getItem (k) { return this.s[k] ?? null }, setItem (k, v) { this.s[k] = v } }
  localStorage.setItem(temple.PLAN_KEY, JSON.stringify({ gems: 3, corruption: 7, nope: 2, maps: '2' }))
  assert.deepEqual(temple.loadPlan(), { gems: 3 })
})

test('temple: itemised temple value matches only temples you can make', () => {
  const L = (name, variant, chaos) => ({ category: 'temples', name, variant, chaos, url: name + variant })
  const priced = temple.priceTemples([
    L('Chronicle of Atzoatl', 'Locus of Corruption, Doryani\'s Institute', 900),
    L('Chronicle of Atzoatl', 'Doryani\'s Institute', 300),
    L('Chronicle of Atzoatl', undefined, 20),
    { category: 'currency', name: 'Doryani\'s Institute', chaos: 5000, url: 'x' }
  ], { gems: 3, corruption: 2 })
  assert.equal(priced.length, 3)
  assert.deepEqual(priced.map(p => p.matches), [false, true, false])
  assert.equal(temple.templeValue(priced).chaos, 300)
  assert.equal(temple.templeValue(temple.priceTemples([], {})), null)
})

const womb = await import('./.build/wombgift.mjs')

test('wombgift: verdict needs enough openings and compares with the sell price', () => {
  const L = (name, chaos) => ({ category: 'wombgifts', name, chaos, url: name })
  let log = {}
  for (const v of [10, 20, 30]) log = womb.addOpening(log, 'Lavish Wombgift', v)
  log = womb.addOpening(log, 'Mysterious Wombgift', 100)
  log = womb.addOpening(log, 'Ancient Wombgift', 5)
  log = womb.addOpening(log, 'Ancient Wombgift', 5)
  log = womb.addOpening(log, 'Ancient Wombgift', 5)
  log = womb.addOpening(log, 'Lavish Wombgift', -1)
  const rows = womb.valueWombgifts([L('Lavish Wombgift', 15), L('Lavish Wombgift', 12), L('Mysterious Wombgift', 3), L('Ancient Wombgift', 40), { category: 'currency', name: 'Divine Orb', chaos: 200, url: '' }], log)
  const by = Object.fromEntries(rows.map(r => [r.name, r]))
  assert.deepEqual(rows.map(r => r.name), ['Ancient Wombgift', 'Lavish Wombgift', 'Mysterious Wombgift'])
  assert.equal(by['Lavish Wombgift'].sell, 12)
  assert.equal(by['Lavish Wombgift'].avgOpen, 20)
  assert.equal(by['Lavish Wombgift'].verdict, 'open')
  assert.equal(by['Ancient Wombgift'].verdict, 'sell')
  assert.equal(by['Mysterious Wombgift'].verdict, 'log')
})

test('wombgift: log keeps the last openings, undo, junk ignored', () => {
  let log = {}
  for (let i = 0; i < womb.KEEP_PER_KIND + 5; i++) log = womb.addOpening(log, 'X', i)
  assert.equal(log.X.length, womb.KEEP_PER_KIND)
  assert.equal(log.X[0], 5)
  log = womb.undoOpening(womb.addOpening({}, 'Y', 1), 'Y')
  assert.deepEqual(log, {})
  assert.deepEqual(womb.addOpening({}, '__proto__', 1), {})
  localStorage.setItem(womb.LOG_KEY, JSON.stringify({ A: [1, 'x', -2, 3], B: 'no', C: [] }))
  assert.deepEqual(womb.loadLog(), { A: [1, 3] })
})

// Deathloom fork (N3): party loot split
const split = await import('./.build/loot-split.mjs')

test('loot split: shares add up to the total, by weight, leftovers to the biggest fractions', () => {
  const m = (name, weight = 1) => ({ name, weight })
  let s = split.splitLoot(100, [m('A'), m('B'), m('C')])
  assert.deepEqual(s.map(x => x.core), [34, 33, 33])
  s = split.splitLoot(1000, [m('A', 2), m('B'), m('C', 0)])
  assert.deepEqual(s.map(x => x.core), [667, 333, 0])
  assert.deepEqual(split.splitLoot(0, [m('A')]).map(x => x.core), [0])
  assert.deepEqual(split.splitLoot(10, [m('A', 0)]).map(x => x.core), [0])
  for (const total of [1, 7, 999, 12345]) {
    const r = split.splitLoot(total, [m('A', 1.5), m('B', 1), m('C', 0.5), m('D', 3)])
    assert.equal(r.reduce((a, x) => a + x.core, 0), total)
  }
})

test('loot split: units, formatting and the copied line', () => {
  assert.equal(split.toCore(2.5, 'div', 200), 500)
  assert.equal(split.toCore(2.5, 'div', null), null)
  assert.equal(split.toCore(80, 'core', null), 80)
  assert.equal(split.toCore(-1, 'core', null), 0)
  assert.equal(split.fmtShare(435, 200, 'c'), '2 div 35 c')
  assert.equal(split.fmtShare(400, 200, 'c'), '2 div')
  assert.equal(split.fmtShare(80, 200, 'ex'), '80 ex')
  assert.equal(split.fmtShare(80, null, 'ex'), '80 ex')
  const shares = split.splitLoot(1000, [{ name: 'Me', weight: 2 }, { name: 'Bob', weight: 1 }, { name: 'Gone', weight: 0 }])
  assert.equal(split.splitLine({ drop: 'Mageblood\n', total: 1000, shares, divRate: 200, short: 'c' }),
    'Mageblood split 5 div (1000 c, 1 div = 200 c): Me x2 3 div 67 c, Bob 1 div 133 c')
})

test('loot split: saved party is cleaned on load', () => {
  globalThis.localStorage = { s: {}, getItem (k) { return this.s[k] ?? null }, setItem (k, v) { this.s[k] = v } }
  assert.deepEqual(split.loadSplit(), split.defaultState())
  localStorage.setItem(split.SPLIT_KEY, JSON.stringify({ members: [{ name: ' Al\nice ', weight: 99 }, null, { name: 5, weight: -1 }], drop: 7 }))
  assert.deepEqual(split.loadSplit(), { members: [{ name: 'Al ice', weight: 10 }, { name: '', weight: 1 }], drop: '' })
})
