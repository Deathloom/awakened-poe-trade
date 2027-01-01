// Deathloom fork (1 Jan 2027, H9 and E8): controller keys (ipc/gamepad.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const g = await import('./.build/gamepad.mjs')

const pad = (...down) => Array.from({ length: 17 }, (_, i) => down.includes(i))

test('button names and pictures for Xbox and PlayStation', () => {
  assert.equal(g.buttonName(0, 'xbox'), 'A')
  assert.equal(g.buttonName(0, 'playstation'), 'Cross')
  assert.equal(g.buttonIcon(3, 'playstation'), '△')
  assert.equal(g.chordName({ hold: 8, press: 12 }, 'xbox'), 'hold View, press D-pad up')
  assert.equal(g.chordName({ hold: 8, press: 12 }, 'playstation'), 'hold Create, press D-pad up')
})

test('which pad: Sony by vendor id or name, else Xbox layout; a pick wins', () => {
  assert.equal(g.layoutOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'auto'), 'playstation')
  assert.equal(g.layoutOf('Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'auto'), 'xbox')
  assert.equal(g.layoutOf('Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'playstation'), 'playstation')
})

test('a key fires once when the press button goes down while the hold button is held', () => {
  const b = g.DEFAULT_CONTROLLER.bindings
  assert.deepEqual(g.firedActions(pad(8), pad(8, 12), b), ['price-check'])
  assert.deepEqual(g.firedActions(pad(8, 12), pad(8, 12), b), []) // still held: no repeat
  assert.deepEqual(g.firedActions(pad(), pad(12), b), []) // no hold button
  assert.deepEqual(g.firedActions(pad(12), pad(8, 12), b), []) // press came first
})

test('settings are cleaned: off by default, junk bindings dropped', () => {
  const c = g.cleanController(null)
  assert.equal(c.enabled, false)
  assert.equal(c.layout, 'auto')
  assert.equal(c.bindings.length, 3)
  const d = g.cleanController({ enabled: true, layout: 'gameboy', bindings: [{ action: 'price-check', hold: 8, press: 8 }, { action: 'nope', hold: 1, press: 2 }, { action: 'scan', hold: 4, press: 0 }] })
  assert.equal(d.enabled, true)
  assert.equal(d.layout, 'auto')
  assert.deepEqual(d.bindings, [{ action: 'scan', hold: 4, press: 0 }])
})
