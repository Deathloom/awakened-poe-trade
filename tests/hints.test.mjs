// Deathloom fork (UI review 13 Dec 2026): first-time hints show once each, one at a
// time, per game, and Show tips again brings them back.
import test from 'node:test'
import assert from 'node:assert/strict'

const mem = new Map()
globalThis.localStorage = {
  get length () { return mem.size },
  key: (i) => [...mem.keys()][i] ?? null,
  getItem: (k) => mem.has(k) ? mem.get(k) : null,
  setItem: (k, v) => { mem.set(k, String(v)) },
  removeItem: (k) => { mem.delete(k) }
}
const h = await import('./.build/hints.mjs')
const tabs = await import('./.build/desktop-tabs.mjs')

test('one at a time, each once', () => {
  h.resetHints()
  h.wantHint('palette')
  h.wantHint('tab:mapping')
  assert.equal(h.currentHint(), 'palette')
  h.dismissHint('palette')
  assert.equal(h.currentHint(), 'tab:mapping')
  assert.equal(h.hintSeen('palette'), true)
  // a place that went away before its hint was seen: it comes back next time
  h.dropHint('tab:mapping', false)
  assert.equal(h.currentHint(), null)
  assert.equal(h.hintSeen('tab:mapping'), false)
  h.wantHint('palette')
  assert.equal(h.currentHint(), null, 'a seen hint does not show again')
  h.wantHint('tab:mapping')
  assert.equal(h.currentHint(), 'tab:mapping')
  h.dismissHint('tab:mapping')
})

test('Show tips again and the tour', () => {
  h.resetHints()
  assert.equal(h.hintSeen('palette'), false)
  assert.ok([...mem.keys()].every(k => !k.startsWith(h.HINT_PREFIX)))
  h.wantHint('palette')
  h.markHintsSeen(h.TOUR_COVERS)
  assert.equal(h.currentHint(), null)
  for (const id of h.TOUR_COVERS) assert.equal(h.hintSeen(id), true)
})

test('game-aware texts, keys filled in', () => {
  // layout review 22 Dec 2026: Lab layouts is Levelling → Trials, with its own PoE2 text
  assert.match(h.hintFor('sub:levelling/trials', 'poe2').text, /ascendancy trials/)
  assert.match(h.hintFor('sub:levelling/trials', 'poe1').text, /run checklist/)
  assert.match(h.hintFor('tab:mapping', 'poe2').text, /waystone/)
  assert.doesNotMatch(h.hintFor('tab:mapping', 'poe1').text, /waystone/)
  assert.equal(h.hintFor('nope', 'poe1'), null)
  assert.equal(h.fillKeys('Press {paletteKey} now', { paletteKey: 'Ctrl + K' }), 'Press Ctrl + K now')
  assert.equal(h.fillKeys('Hold {sheetKey}', { sheetKey: null }, 'a key'), 'Hold a key')
  // no PoE1-only words in a PoE2 hint
  for (const id of Object.keys(h.HINTS)) {
    const t = h.hintFor(id, 'poe2')?.text ?? ''
    assert.doesNotMatch(t, /\ba map\b|map timer|\bLab\b|Atlas tree|Heist|Delve/, `${id} in PoE2`)
  }
})

test('every sub-tab hint names a real sub-tab', () => {
  for (const id of Object.keys(h.HINTS)) {
    const m = /^(tab|sub):([a-z]+)(?:\/([a-z]+))?$/.exec(id)
    if (!m) continue
    assert.ok(tabs.VIEWS.some(v => v.key === m[2]), id)
    if (m[1] === 'sub') assert.ok(tabs.allSubTabs(m[2]).some(t => t.id === m[3]), id)
  }
})
