import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRate, loopResult, fairRate, loopLine, parseLoopState } from './.build/swap-loop.mjs'

test('reads ratios as you give : you get', () => {
  assert.equal(parseRate('1:180'), 180)
  assert.equal(parseRate('3 : 40'), 40 / 3)
  assert.equal(parseRate('180'), 180)
  assert.equal(parseRate('0,5'), 0.5)
  assert.equal(parseRate('abc'), null)
  assert.equal(parseRate('0:5'), null)
})

test('loop gain and legs against poe.ninja', () => {
  // divine 200c, exalted 1c... chaos 1: div → 210 chaos, chaos → 0.5 ex each? use simple numbers
  const legs = [
    { rate: 210, fair: fairRate(200, 1) },
    { rate: 1 / 2, fair: fairRate(1, 2) },
    { rate: 1 / 100, fair: fairRate(2, 200) }
  ]
  const r = loopResult(legs)
  assert.ok(Math.abs(r.back - 1.05) < 1e-9)
  assert.ok(Math.abs(r.pct - 5) < 1e-9)
  assert.ok(Math.abs(r.legs[0].pct - 5) < 1e-9)
  assert.ok(Math.abs(r.legs[1].pct) < 1e-9)
  assert.equal(loopLine(r, 'Divine Orb'), '1 Divine Orb comes back as 1.05: 5% gain per loop.')
})

test('missing ratio gives no result', () => {
  const r = loopResult([{ rate: 2, fair: null }, { rate: null, fair: null }, { rate: 1, fair: null }])
  assert.equal(r.back, null)
  assert.equal(loopLine(r, 'X'), 'Type all three ratios to see the loop.')
})

test('saved state is cleaned', () => {
  assert.deepEqual(parseLoopState('{"names":["A",3],"rates":["1:2"]}'), { names: ['A', '', ''], rates: ['1:2', '', ''] })
  assert.deepEqual(parseLoopState('bad'), { names: ['', '', ''], rates: ['', '', ''] })
})
