// Deathloom fork (22 Dec ideas, #18): defence drift warning (defence-drift.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const d = await import('./.build/defence-drift.mjs')

const A = { Life: 5000, TotalEHP: 40000, PhysicalMaximumHitTaken: 8000, FireResist: 76, ColdResist: 80, ChaosResist: 20 }

test('snapshot keeps only defence stats that are numbers', () => {
  assert.deepEqual(d.defSnapshot({ Life: 10, CombinedDPS: 99, FireResist: undefined, ColdResist: NaN }), { Life: 10 })
  assert.deepEqual(d.defSnapshot(undefined), {})
})

test('drops past the threshold are listed, small ones and gains are not', () => {
  const B = { ...A, Life: 4600, TotalEHP: 30000, PhysicalMaximumHitTaken: 9000, ColdResist: 78 }
  const lines = d.driftLines(A, B, 10)
  assert.deepEqual(lines.map(l => l.stat), ['TotalEHP'])
  assert.equal(d.fmtDrift(lines[0]), 'Effective HP 40,000 → 30,000')
})

test('a capped resist falling below 75 always counts; off means no lines', () => {
  const B = { ...A, FireResist: 73 }
  assert.deepEqual(d.driftLines(A, B, 20).map(l => l.stat), ['FireResist'])
  assert.equal(d.fmtDrift(d.driftLines(A, B, 20)[0]), 'Fire res 76% → 73%')
  assert.deepEqual(d.driftLines(A, { ...A, ChaosResist: 9 }, 10).map(l => l.stat), ['ChaosResist'])
  assert.deepEqual(d.driftLines(A, { Life: 1 }, 0), [])
})

test('checkDrift: first sight and no-drop versions become the baseline, a drop keeps the old one', () => {
  const k = d.driftKey('Totems', 'Endgame')
  let r = d.checkDrift({}, k, A, 10, 1)
  assert.deepEqual(r.lines, [])
  assert.deepEqual(r.store[k].snap, A)
  const worse = { ...A, Life: 3000 }
  const r2 = d.checkDrift(r.store, k, worse, 10, 2)
  assert.equal(r2.lines.length, 1)
  assert.deepEqual(r2.store[k].snap, A)
  // accepting puts the new numbers in
  const acc = d.putBaseline(r2.store, k, worse, 3)
  assert.deepEqual(d.checkDrift(acc, k, worse, 10, 4).lines, [])
  // other item sets are separate
  assert.deepEqual(d.checkDrift(r2.store, d.driftKey('Totems', 'League start'), worse, 10, 5).lines, [])
})

test('store is capped and bad JSON reads as empty', () => {
  let s = {}
  for (let i = 0; i < 70; i++) s = d.putBaseline(s, 'b' + i, { Life: i }, i)
  assert.equal(Object.keys(s).length, 60)
  assert.ok(s.b69 && !s.b0)
  assert.deepEqual(d.parseDriftStore('nope'), {})
  assert.deepEqual(d.parseDriftStore('[1]'), {})
})
