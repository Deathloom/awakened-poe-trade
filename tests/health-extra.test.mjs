// Deathloom fork (backlog #8): health check extras.
import test from 'node:test'
import assert from 'node:assert/strict'

const { hotkeyHealth, ocrHealth, pob2Health } = await import('./.build/health-extra.mjs')

test('hotkeys: taken by another program is red and names the keys', () => {
  const h = hotkeyHealth({ taken: ['Ctrl + D', 'Alt + W'], reserved: [], tried: true })
  assert.equal(h.ok, false)
  assert.notEqual(h.warn, true)
  assert.match(h.detail, /Ctrl \+ D, Alt \+ W/)
  assert.match(h.detail, /they do nothing/)
})

test('hotkeys: long lists are shortened', () => {
  const h = hotkeyHealth({ taken: ['A', 'B', 'C', 'D', 'E', 'F', 'A'], reserved: [], tried: true })
  assert.match(h.detail, /A, B, C, D and 2 more/)
})

test('hotkeys: keys the game needs are a warning', () => {
  const h = hotkeyHealth({ taken: [], reserved: ['Ctrl + C'], tried: false })
  assert.equal(h.ok, false)
  assert.equal(h.warn, true)
  assert.match(h.detail, /that key/)
})

test('hotkeys: not started, not tried, all fine', () => {
  assert.equal(hotkeyHealth(null).warn, true)
  assert.match(hotkeyHealth({ taken: [], reserved: [], tried: false }).detail, /first time the game is in front/)
  assert.equal(hotkeyHealth({ taken: [], reserved: [], tried: true }).detail, 'all registered')
})

test('screen reading', () => {
  assert.equal(ocrHealth(true).ok, true)
  assert.equal(ocrHealth(false).ok, false)
  assert.equal(ocrHealth(null).warn, true)
})

test('PoB for PoE2', () => {
  assert.match(pob2Health({ state: 'ready', version: 'v0.24.0' }).detail, /v0\.24\.0/)
  assert.equal(pob2Health({ state: 'missing' }).ok, true)
  assert.equal(pob2Health({ state: 'updating' }).ok, true)
  const e = pob2Health({ state: 'error', error: 'download failed' })
  assert.equal(e.ok, false)
  assert.match(e.detail, /download failed/)
  assert.equal(pob2Health(null).ok, true)
})
