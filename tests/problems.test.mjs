// Deathloom fork (problem dot, 4 Dec 2026): what lights the dot, and when it goes out.
import test from 'node:test'
import assert from 'node:assert/strict'

const { Problems, ninjaGame, SCAN_SHOWN_MS } = await import('./.build/problems.mjs')

function make () {
  let now = 1_000_000
  const sent = []
  const p = new Problems((list) => sent.push(list), () => now, (t) => t.replaceAll('C:\\Users\\me', '~'))
  return { p, sent, tick: (ms) => { now += ms } }
}

test('problems: nothing wrong, nothing sent', () => {
  const { p, sent } = make()
  p.onLogLine('info [app] started')
  p.onLogLine('warn [x] meh')
  p.onNinja('poe.ninja/poe1/api/x?league=A', { ok: true })
  assert.deepEqual(p.list(), [])
  assert.equal(sent.length, 0)
})

test('problems: error lines count until seen, scrubbed', () => {
  const { p, sent } = make()
  p.onLogLine('error [main] boom at C:\\Users\\me\\file\nstack line')
  p.onLogLine('error [overlay] second')
  const [e] = p.list()
  assert.equal(e.key, 'errors')
  assert.equal(e.level, 'error')
  assert.match(e.text, /^2 errors /)
  assert.match(e.text, /Last: \[overlay\] second$/)
  p.errorsSeen()
  assert.deepEqual(p.list(), [])
  p.onLogLine('error [main] boom at C:\\Users\\me\\file')
  assert.match(p.list()[0].text, /^1 error .*~\\file$/)
  assert.ok(sent.length >= 3)
})

test('problems: poe.ninja per game, old copy is a warning, fresh clears it', () => {
  const { p } = make()
  assert.equal(ninjaGame('poe.ninja/poe2/api/economy/x'), 'poe2')
  assert.equal(ninjaGame('poe.ninja/poe1/api/x'), 'poe1')
  assert.equal(ninjaGame('www.pathofexile.com/api'), null)
  const a = 'poe.ninja/poe2/api/economy/exchange/current/overview?league=X&type=Currency'
  const b = 'poe.ninja/poe2/api/economy/stash/current/item/overview?league=X&type=UniqueWeapon'
  p.onNinja(a, { ok: false, staleAt: 500_000, error: 'net::ERR' })
  p.onNinja(b, { ok: false, error: 'timeout' })
  let list = p.list()
  assert.equal(list.length, 1)
  assert.equal(list[0].game, 'poe2')
  assert.equal(list[0].level, 'error')
  assert.match(list[0].text, /couldn't be downloaded \(timeout\)/)
  p.onNinja(b, { ok: true })
  list = p.list()
  assert.equal(list[0].level, 'warn')
  assert.match(list[0].text, /old copy from \d\d:\d\d/)
  p.onNinja(a, { ok: true })
  assert.deepEqual(p.list(), [])
})

test('problems: a list not asked for again is forgotten', () => {
  const { p, tick } = make()
  p.onNinja('poe.ninja/poe1/api/x?league=Old', { ok: false, error: 'x' })
  tick(46 * 60 * 1000)
  assert.deepEqual(p.list(), [])
})

test('problems: scan misses go out after a while; per-game slots', () => {
  const { p, tick } = make()
  p.onScanMisread('map-scan', 'poe1', 2, 10)
  p.onScanMisread('map-scan', 'poe2', 1, 1)
  const list = p.list()
  assert.equal(list.length, 2)
  assert.ok(list.some(x => x.game === 'poe1' && x.text === 'Map scan: 2 of 10 lines not read'))
  assert.ok(list.some(x => x.game === 'poe2' && x.text === 'Waystone scan found nothing it could read'))
  tick(SCAN_SHOWN_MS + 1)
  assert.deepEqual(p.list(), [])
})

test('problems: set keeps the start time for the same text, clears with null', () => {
  const { p, tick } = make()
  p.set('pob', { level: 'error', text: 'PoB missing' }, 'poe1')
  const at = p.list()[0].at
  tick(60_000)
  p.set('pob', { level: 'error', text: 'PoB missing' }, 'poe1')
  assert.equal(p.list()[0].at, at)
  p.set('pob', null, 'poe1')
  assert.deepEqual(p.list(), [])
})

test('problems: a hotkey another program holds is an amber notice with its keys, not an error', () => {
  const { p } = make()
  p.onLogLine('warn [Shortcuts] Failed to register a shortcut "Ctrl + Alt + Space". It is already registered by another application.')
  p.set('hotkeys', { level: 'warn', text: 'Another program uses Ctrl + Alt + Space', keys: ['Ctrl + Alt + Space'] })
  const list = p.list()
  assert.equal(list.length, 1)
  assert.equal(list[0].key, 'hotkeys')
  assert.equal(list[0].level, 'warn')
  assert.deepEqual(list[0].keys, ['Ctrl + Alt + Space'])
  p.set('hotkeys', null)
  assert.deepEqual(p.list(), [])
})
