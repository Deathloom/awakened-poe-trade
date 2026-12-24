// Deathloom fork (4 Dec 2026): Ctrl+K jump to anything
import test from 'node:test'
import assert from 'node:assert/strict'

const p = await import('./.build/palette-index.mjs')
const tabs = await import('./.build/desktop-tabs.mjs')

const PAGES = [
  { id: 'hotkeys', label: 'Hotkeys', keywords: 'keys shortcut keyboard' },
  { id: 'callouts', label: 'Notifications and sounds', keywords: 'voice tts' },
  { id: 'tools', label: 'Troubleshooting', keywords: 'diagnostics' },
  { id: 'data', label: 'Your data', keywords: 'backup' }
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
  assert.ok(!e.some(x => x.label === 'Div card flips'))
  assert.ok(p.buildPalette('poe1', [], PAGES).some(x => x.label === 'Div card flips'))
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
  assert.deepEqual(p.routeOf('tool/price-check'), { view: 'learn', sub: 'help', helpKey: 'tool:price-check' })
  assert.deepEqual(p.routeOf('do/alerts'), { view: '', action: 'alerts' })
  assert.deepEqual(p.routeOf('settings/hotkeys'), { view: 'settings', settingsPage: 'hotkeys' })
  assert.deepEqual(p.routeOf('mapping/farm'), { view: 'mapping', sub: 'farm' })
  assert.equal(p.routeOf('nope'), null)
  assert.equal(p.routeOf('../x'), null)
})

test('search: label first, initials, every word must match', () => {
  const e = p.buildPalette('poe1', [], PAGES)
  assert.equal(p.searchPalette(e, 'loot split').some(x => x.go === 'mapping/split'), false)
  assert.equal(p.searchPalette(e, 'content val')[0].go, 'league/rewards')
  assert.ok(p.searchPalette(e, 'cv').some(x => x.go === 'league/rewards'))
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

// UI review 13 Dec 2026: Dashboard panels, commands and per-game tool names
test('Dashboard panels and commands are in the list', () => {
  for (const game of ['poe1', 'poe2']) {
    const e = p.buildPalette(game, [], PAGES)
    const panels = e.filter(x => x.kind === 'panel')
    assert.ok(panels.length > 10, `${game} panels`)
    assert.ok(panels.every(x => x.go === 'overview'))
    assert.ok(panels.some(x => x.label === 'Boss readiness'))
    assert.equal(panels.some(x => x.label === 'Atlas tree'), game === 'poe1', `${game} Atlas tree panel`)
    const tips = e.find(x => x.go === 'do/reset-tips')
    assert.ok(tips && tips.kind === 'command')
    assert.deepEqual(p.routeOf('do/reset-tips'), { view: '', action: 'reset-tips' })
    assert.deepEqual(p.routeOf('do/tour'), { view: '', action: 'tour' })
  }
  assert.equal(p.routeOf('do/nope'), null)
  assert.equal(p.routeOf('do'), null)
  // a switched-off module hides its panels too
  assert.ok(!p.buildPalette('poe1', ['mapping'], PAGES).some(x => x.kind === 'panel' && x.label === 'Atlas tree'))
  // 22 Dec 2026: the friends' Trade board is gone
  assert.ok(!p.buildPalette('poe1', [], PAGES).some(x => x.label === 'Trade board'))
})

test('tools carry each game\'s name and only show in their game', () => {
  const one = p.buildPalette('poe1', [], PAGES)
  const two = p.buildPalette('poe2', [], PAGES)
  assert.ok(one.some(x => x.label === 'Map check' && x.go === 'tool/map-check'))
  assert.ok(two.some(x => x.label === 'Waystone check' && x.go === 'tool/map-check'))
  assert.equal(p.searchPalette(two, 'map check')[0]?.go, 'tool/map-check', 'the PoE1 name still finds it in PoE2')
  assert.ok(two.some(x => x.go === 'build/build' && x.label === 'Save to the PoE2 Build Planner'))
  assert.ok(!one.some(x => x.label === 'Save to the PoE2 Build Planner'))
  assert.ok(one.some(x => x.label === 'Build card for Discord') && two.some(x => x.label === 'Build card for Discord'))
})
