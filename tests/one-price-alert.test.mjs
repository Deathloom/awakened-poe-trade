// Deathloom fork (review item 10): one price alert type. "% move" is two price
// lines, and old % alerts of watched items move into main's price alerts once.
import test from 'node:test'
import assert from 'node:assert/strict'

const wl = await import('./.build/watchlist-store.mjs')
const pa = await import('./.build/price-alerts.mjs')

const watched = (key, alert, extra = {}) => ({ key, ns: 'ITEM', name: key, label: `${key} label`, league: 'L', addedAt: 0, points: [], ...(alert ? { alert } : {}), ...extra })

test('one alert: % move is a line above and a line below', () => {
  assert.deepEqual(wl.moveLines(100, 10), [{ dir: 'above', value: 110 }, { dir: 'below', value: 90 }])
  assert.deepEqual(wl.moveLines(0.05, 20), [{ dir: 'above', value: 0.06 }, { dir: 'below', value: 0.04 }], 'cheap items keep their decimals')
  assert.deepEqual(wl.moveLines(1234, 50), [{ dir: 'above', value: 1850 }, { dir: 'below', value: 617 }])
  for (const [base, pct] of [[0, 10], [-5, 10], [NaN, 10], [10, 0], [10, 100], [10, NaN]]) {
    assert.deepEqual(wl.moveLines(base, pct), [], `${base} / ${pct}`)
  }
  assert.deepEqual(wl.MOVE_STEPS, [10, 20, 50], 'same steps as the old bell')
})

test('one alert: % move inputs pass main\'s own checks, PoE1 and PoE2', () => {
  const item = { league: 'L', type: 'Currency', name: 'Chaos Orb', label: 'Chaos Orb' }
  const p1 = wl.moveAlertInputs(item, 50, 20, 'poe1')
  assert.equal(p1.length, 2)
  for (const r of p1) {
    assert.equal(r.unit, 'chaos')
    assert.equal(r.game, undefined, 'PoE1 alerts carry no game')
    assert.deepEqual(pa.validateAlertInput(r, 0), r)
  }
  const p2 = wl.moveAlertInputs({ ...item, variant: 'Relic' }, 50, 20, 'poe2')
  for (const r of p2) {
    assert.equal(r.unit, 'exalted')
    assert.equal(r.game, 'poe2')
    assert.deepEqual(pa.validateAlertInput(r, 0), r)
  }
  assert.equal(pa.isDuplicateAlert(p1, p2[0]), false, 'PoE1 and PoE2 lines are different alerts')
})

test('one alert: old % alerts become price alerts once their type is known', () => {
  const list = [
    watched('a', { pct: 10, base: 100 }),
    watched('b'),
    watched('c', { pct: 50, base: 2 }),
    watched('d', { pct: 20, base: 10 })
  ]
  const types = { a: 'Currency', b: 'Currency', c: 'UniqueWeapon' }
  const plan = wl.oldAlertMove(list, w => types[w.key], [], 'poe1')
  assert.equal(plan.full, false)
  assert.deepEqual(plan.moves.map(m => m.key), ['a', 'c'], 'b has no old alert, d has no price yet (waits)')
  assert.deepEqual(plan.moves[0].inputs.map(r => [r.dir, r.value, r.unit, r.type, r.label]),
    [['above', 110, 'chaos', 'Currency', 'a label'], ['below', 90, 'chaos', 'Currency', 'a label']])
  assert.deepEqual(plan.moves[1].inputs.map(r => r.value), [3, 1])

  // PoE2 list: exalted + game poe2
  const plan2 = wl.oldAlertMove([watched('x', { pct: 10, base: 100 })], () => 'Currency', [], 'poe2')
  assert.deepEqual(plan2.moves[0].inputs.map(r => [r.unit, r.game]), [['exalted', 'poe2'], ['exalted', 'poe2']])
})

test('one alert: lines main already has are skipped, a dead old alert is just dropped', () => {
  const have = wl.moveAlertInputs({ league: 'L', type: 'Currency', name: 'a', label: 'a label' }, 100, 10, 'poe1').slice(0, 1)
  const plan = wl.oldAlertMove([watched('a', { pct: 10, base: 100 }), watched('z', { pct: 10, base: 0 })], () => 'Currency', have, 'poe1')
  assert.deepEqual(plan.moves.map(m => [m.key, m.inputs.map(r => r.dir)]), [['a', ['below']], ['z', []]])
})

test('one alert: nothing moves (and nothing is lost) when main\'s list would be too long', () => {
  const list = [watched('a', { pct: 10, base: 100 }), watched('b', { pct: 10, base: 100 })]
  const rules = Array.from({ length: pa.MAX_PRICE_ALERTS - 3 }, (_, i) =>
    ({ league: 'L', type: 'Currency', name: `r${i}`, label: 'r', dir: 'above', value: 1, unit: 'chaos' }))
  assert.deepEqual(wl.oldAlertMove(list, () => 'Currency', rules, 'poe1'), { moves: [], full: true })
  assert.equal(wl.oldAlertMove(list.slice(0, 1), () => 'Currency', rules, 'poe1').full, false, 'two more fit')
})

test('100 ideas #6: watched groups, ready names first, Other last, folded kept', () => {
  const items = [{ k: 1 }, { k: 2, group: 'To sell' }, { k: 3, group: 'Mapping' }, { k: 4, group: 'League start' }, { k: 5, group: 'To sell' }]
  const g = wl.groupWatched(items, ['To sell'])
  assert.deepEqual(g.map(x => [x.label, x.items.length, x.folded]), [['League start', 1, false], ['To sell', 2, true], ['Mapping', 1, false], ['Other', 1, false]])
  assert.deepEqual(wl.groupWatched([{ k: 1 }], []).map(x => x.name), [''], 'no groups: one list')
})
