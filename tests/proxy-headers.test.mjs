// Deathloom fork (security baseline 6 Dec 2026): the /proxy/ route forwards an
// allow-list of headers; the phone link key never leaves the PC.
import test from 'node:test'
import assert from 'node:assert/strict'

const mod = await import('./.build/proxy-headers.mjs')
const { forwardedRequestHeaders } = mod
const { urlWithoutKey } = await import('./.build/strip-key.mjs')

test('proxy drops cookie, referer and authorization, keeps what the trade site needs', () => {
  const out = forwardedRequestHeaders({
    cookie: 'orbhoarder_key=SECRET',
    referer: 'http://192.168.0.5:47284/?desktop&key=SECRET',
    authorization: 'Bearer x',
    'proxy-authorization': 'Basic y',
    'x-forwarded-for': '10.0.0.2',
    accept: 'application/json',
    'Content-Type': 'application/json',
    'x-requested-with': 'XMLHttpRequest'
  })
  assert.deepEqual(out, { accept: 'application/json', 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest' })
})

test('proxy keeps repeated headers and skips undefined ones', () => {
  assert.deepEqual(forwardedRequestHeaders({ accept: ['a', 'b'], pragma: undefined }), { accept: ['a', 'b'] })
})

test('page URL loses the key but keeps other parameters and the hash', () => {
  assert.equal(urlWithoutKey('http://192.168.0.5:47284/?desktop&key=abc&view=map#x'), '/?desktop&view=map#x')
  assert.equal(urlWithoutKey('http://127.0.0.1:47284/?desktop'), undefined)
})

test('page URL with only the key becomes the bare path', () => {
  assert.equal(urlWithoutKey('http://192.168.0.5:47284/?key=abc'), '/')
})

test('shared poe.ninja lists are asked for in full: no conditional headers (no bodiless 304)', () => {
  const { sharedListRequestHeaders } = mod
  assert.deepEqual(sharedListRequestHeaders({
    accept: 'application/json',
    'if-none-match': 'W/"abc"',
    'If-Modified-Since': 'Thu, 10 Dec 2026 15:31:00 GMT',
    cookie: 'orbhoarder_key=SECRET'
  }), { accept: 'application/json' })
})
