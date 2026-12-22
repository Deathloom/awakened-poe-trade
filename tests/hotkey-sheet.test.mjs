// Deathloom fork (backlog #6): hotkey card over the game.
import test from 'node:test'
import assert from 'node:assert/strict'

const { hotkeySheet, sheetLine, SHEET_KEYS, sheetKeyAfterClash } = await import('./.build/hotkey-sheet.mjs')
const names = (p) => ({ tree: 'Tree map', session: 'Session' })[p]

test('groups in a fixed order with readable names', () => {
  const g = hotkeySheet([
    { shortcut: 'Ctrl + D', action: { type: 'copy-item', target: 'price-check', focusOverlay: false } },
    { shortcut: 'Shift + Space', action: { type: 'toggle-overlay' } },
    { shortcut: 'F5', action: { type: 'paste-in-chat', text: '/hideout', send: true } },
    { shortcut: 'Alt + T', action: { type: 'trigger-event', target: 'panel:tree' } },
    { shortcut: 'Alt + S', action: { type: 'ocr-text', target: 'scan' } },
    { shortcut: 'Ctrl + K', action: { type: 'trigger-event', target: 'command-palette' } }
  ], names)
  assert.deepEqual(g.map(x => x.group), ['Items', 'Panels', 'Overlay', 'Chat and stash'])
  assert.equal(g[0].lines[0].what, 'Check the hovered item while the keys are held')
  assert.equal(g[1].lines[0].what, 'Tree map')
  assert.deepEqual(g[2].lines.map(l => l.what), ['Open or close the overlay', 'Jump to anything'])
  assert.equal(g[3].lines[0].what, 'Send "/hideout" in chat')
})

test('skips test-only, empty keys, unknown events and duplicates', () => {
  const g = hotkeySheet([
    { shortcut: 'F1', action: { type: 'test-only' } },
    { shortcut: '', action: { type: 'toggle-overlay' } },
    { shortcut: 'F2', action: { type: 'trigger-event', target: 'something-new' } },
    { shortcut: 'F3', action: { type: 'stash-search', text: 'a very long stash search text that goes on' } },
    { shortcut: 'F3', action: { type: 'stash-search', text: 'a very long stash search text that goes on' } }
  ], names)
  assert.equal(g.length, 1)
  assert.equal(g[0].lines.length, 1)
  assert.match(g[0].lines[0].what, /…"$/)
})

test('unknown panel falls back to its id', () => {
  assert.equal(sheetLine({ shortcut: 'F4', action: { type: 'trigger-event', target: 'panel:cheats' } }, names).what, 'cheats')
})

test('sheet keys are plain keys', () => {
  assert.ok(SHEET_KEYS.includes('F1'))
  assert.ok(SHEET_KEYS.every(k => !k.includes('+')))
})

test('F5 / F9 (default /hideout and /exit) are not offered; a saved one on a chat key goes off', () => {
  assert.ok(!SHEET_KEYS.includes('F5'))
  assert.ok(!SHEET_KEYS.includes('F9'))
  const chat = ['F5', 'F9', null]
  assert.equal(sheetKeyAfterClash('F5', chat), null)
  assert.equal(sheetKeyAfterClash('F9', chat), null)
  // chat command moved elsewhere: the saved key is kept
  assert.equal(sheetKeyAfterClash('F5', ['F6', null]), 'F5')
  // offered keys, off and unset are left alone
  assert.equal(sheetKeyAfterClash('F1', ['F1']), 'F1')
  assert.equal(sheetKeyAfterClash(null, chat), null)
  assert.equal(sheetKeyAfterClash(undefined, chat), undefined)
})

// 22 Dec ideas #38: Hide all cards key shows on the hotkey card under Overlay
test('hide all cards key is named on the hotkey card', () => {
  const l = sheetLine({ shortcut: 'F7', action: { type: 'trigger-event', target: 'hide-cards' } }, () => undefined)
  assert.equal(l.group, 'Overlay')
  assert.match(l.what, /Hide or show all cards/)
})
