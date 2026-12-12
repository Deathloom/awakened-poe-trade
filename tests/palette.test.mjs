// Deathloom fork (4 Dec 2026): Ctrl+K jump to anything
import test from 'node:test'
import assert from 'node:assert/strict'

const p = await import('./.build/palette-index.mjs')
const tabs = await import('./.build/desktop-tabs.mjs')

const PAGES = [
  { id: 'hotkeys', label: 'Hotkeys', keywords: 'keys shortcut keyboard' },
  { id: 'callouts', label: 'Spoken callouts', keywords: 'voice tts' },
  { id: 'tools', label: 'Tools', keywords: 'backup diagnostics' }
]

test('every tab and sub-tab of each game is in the list and routes', () => {
  for (const game of ['poe1', 'poe2']) {
    const gos = new Set(p.buildPalette(game, [], PAGES).map(e => e.go))
    for (const v of tabs.VIEWS) {
      assert.ok(gos.has(v.key), `${game} ${v.key}`)
      if (v.key === 'settings' || v.key === 'overview') continue
      for (const s of tabs.subTabsFor(v.key, game)) assert.ok(gos.has(`${v.key}/${s.id}`), `${game} ${v.key}/${s.id}`)
    }
    for (const g of gos) assert.ok(p.routeOf(g), `route for ${g}`)
  }
})

test('PoE2 leaves out PoE1-only sub-tabs and tools', () => {
  const e = p.buildPalette('poe2', [], PAGES)
  assert.ok(!e.some(x => x.go === 'mapping/atlas'))
  assert.ok(!e.some(x => x.label === 'Div cards'))
  assert.ok(p.buildPalette('poe1', [], PAGES).some(x => x.go === 'mapping/atlas'))
})

test('Switchboard: switched-off modules are hidden', () => {
  const e = p.buildPalette('poe1', ['mapping', 'scan', 'price'], PAGES)
  assert.ok(!e.some(x => x.go.startsWith('mapping')))
  assert.ok(!e.some(x => x.go === 'tool/map-scan'))
  assert.ok(!e.some(x => x.go === 'tool/price-check'))
  assert.ok(e.some(x => x.go === 'build'))
  assert.ok(e.some(x => x.go === 'settings/hotkeys'))
  // the Levelling tab follows the Levelling guide module, Build its own
  const lev = p.buildPalette('poe1', ['levelling'], PAGES)
  assert.ok(!lev.some(x => x.go === 'levelling'))
  assert.ok(lev.some(x => x.go === 'build'))
})

test('tools in Settings go to their page; game tools to Help', () => {
  const e = p.buildPalette('poe1', [], PAGES)
  assert.equal(e.find(x => x.label === 'Spoken callouts' && x.kind === 'tool').go, 'settings/callouts')
  assert.equal(e.find(x => x.label === 'Save diagnostics').go, 'settings/tools')
  assert.deepEqual(p.routeOf('tool/price-check'), { view: 'reference', sub: 'help', helpKey: 'tool:price-check' })
  assert.deepEqual(p.routeOf('settings/hotkeys'), { view: 'settings', settingsPage: 'hotkeys' })
  assert.deepEqual(p.routeOf('mapping/split'), { view: 'mapping', sub: 'split' })
  assert.equal(p.routeOf('nope'), null)
  assert.equal(p.routeOf('../x'), null)
})

test('search: label first, initials, every word must match', () => {
  const e = p.buildPalette('poe1', [], PAGES)
  assert.equal(p.searchPalette(e, 'loot split')[0].go, 'mapping/split')
  assert.equal(p.searchPalette(e, 'content val')[0].go, 'profit/content')
  assert.ok(p.searchPalette(e, 'cv').some(x => x.go === 'profit/content'))
  assert.equal(p.searchPalette(e, 'hotk')[0].go, 'settings/hotkeys')
  assert.equal(p.searchPalette(e, 'zzzq qqq').length, 0)
  assert.equal(p.searchPalette(e, '').length, Math.min(50, e.length))
})

test('recent picks first, no repeats', () => {
  const r = p.pushRecent(p.pushRecent(p.pushRecent([], 'a'), 'b'), 'a')
  assert.deepEqual(r, ['a', 'b'])
  const e = p.buildPalette('poe1', [], PAGES)
  const out = p.withRecentFirst(e, ['settings/hotkeys', 'gone'])
  assert.equal(out[0].go, 'settings/hotkeys')
  assert.equal(out.length, e.length)
})

test('key match and hotkey clash', () => {
  const k = { code: 'KeyK', ctrlKey: true, shiftKey: false, altKey: false }
  assert.ok(p.keyMatches('Ctrl + K', k))
  assert.ok(!p.keyMatches('Ctrl + Shift + K', k))
  assert.ok(!p.keyMatches(null, k))
  assert.ok(p.keyMatches('Alt + 1', { code: 'Digit1', ctrlKey: false, shiftKey: false, altKey: true }))
  const cfg = { pob: { paletteKey: 'Ctrl + K', guideKey: 'Ctrl + H' }, widgets: [{ hotkeyHold: 'Ctrl', hotkey: 'D' }] }
  assert.ok(!p.hotkeyClash(cfg, 'Ctrl + K'))
  assert.ok(p.hotkeyClash(cfg, 'Ctrl + H'))
  assert.ok(p.hotkeyClash(cfg, 'Ctrl + D'))
  assert.ok(!p.hotkeyClash(cfg, null))
})
