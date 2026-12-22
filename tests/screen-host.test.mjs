// Deathloom fork (screen tests, 22 Dec 2026): the stand-in host the Playwright screen
// tests run against (tests/screens/mock-host.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeFrames, distPath, onClientEvent, resetState, state, startServer } from './screens/mock-host.mjs'

function maskedFrame (text) {
  const data = Buffer.from(text, 'utf8')
  const mask = Buffer.from([1, 2, 3, 4])
  const len = data.length
  const head = len < 126 ? Buffer.from([0x81, 0x80 | len]) : len < 65536 ? Buffer.from([0x81, 0x80 | 126, len >> 8, len & 255]) : null
  const body = Buffer.from(data.map((b, i) => b ^ mask[i % 4]))
  return Buffer.concat([head, mask, body])
}

test('screen host: reads masked text frames, small and large, and keeps a cut-off frame', () => {
  const a = maskedFrame('{"name":"x"}')
  const b = maskedFrame('y'.repeat(300))
  const { frames, rest } = decodeFrames(Buffer.concat([a, b.subarray(0, 50)]))
  assert.equal(frames.length, 1)
  assert.equal(frames[0].data.toString(), '{"name":"x"}')
  assert.equal(rest.length, 50)
  const again = decodeFrames(Buffer.concat([rest, b.subarray(50)]))
  assert.equal(again.frames[0].data.toString(), 'y'.repeat(300))
})

test('screen host: serves only files under renderer/dist', () => {
  assert.ok(distPath('/index.html').endsWith('index.html'))
  assert.ok(distPath('/').endsWith('index.html'))
  assert.equal(distPath('/%2e%2e/%2e%2e/package.json'), null)
  assert.equal(distPath('/%E0%A4%A'), null)
})

test('screen host: keeps saved settings and the app\'s error reports', () => {
  resetState()
  onClientEvent({ name: 'CLIENT->MAIN::save-config', payload: { contents: '{"game":"poe2"}', isTemporary: false } })
  onClientEvent({ name: 'CLIENT->MAIN::report-error', payload: { message: 'boom', where: 'desktop' } })
  onClientEvent({ name: 'CLIENT->MAIN::something-else', payload: {} })
  onClientEvent(null)
  assert.equal(state.contents, '{"game":"poe2"}')
  assert.deepEqual(state.errors.map(e => e.message), ['boom'])
  resetState()
  assert.equal(state.contents, null)
  assert.deepEqual(state.errors, [])
})

test('screen host: answers /config and turns away proxied sites', async () => {
  const server = await startServer(0)
  try {
    const { port } = server.address()
    const cfg = await (await fetch(`http://127.0.0.1:${port}/config`)).json()
    assert.equal(cfg.contents, null)
    assert.equal((await fetch(`http://127.0.0.1:${port}/proxy/poe.ninja/api`)).status, 503)
  } finally { server.close() }
})
