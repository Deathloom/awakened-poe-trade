// Deathloom fork (W15): module Switchboard, its presets and the hotkey filter.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/modules.mjs')
const ap = await import('./.build/all-panels.mjs')

const act = (action, shortcut = 'Ctrl + X') => ({ shortcut, action })

test('switchboard: hotkeys map to their module', () => {
  assert.equal(m.moduleOfAction({ type: 'copy-item', target: 'price-check' }), 'price')
  assert.equal(m.moduleOfAction({ type: 'copy-item', target: 'open-wiki' }), 'item')
  assert.equal(m.moduleOfAction({ type: 'copy-item', target: 'loot-filter' }), 'filter')
  assert.equal(m.moduleOfAction({ type: 'copy-item', target: 'board-post' }), 'friends')
  assert.equal(m.moduleOfAction({ type: 'ocr-text', target: 'scan' }), 'scan')
  assert.equal(m.moduleOfAction({ type: 'paste-in-chat', text: '/hideout', send: true }), 'chat')
  assert.equal(m.moduleOfAction({ type: 'stash-search', text: 'x' }), 'chat')
  assert.equal(m.moduleOfAction({ type: 'trigger-event', target: 'panel:atlas' }), 'mapping')
  assert.equal(m.moduleOfAction({ type: 'trigger-event', target: 'panel:money' }), 'trade')
  assert.equal(m.moduleOfAction({ type: 'trigger-event', target: 'open-pob' }), 'build')
  assert.equal(m.moduleOfAction({ type: 'trigger-event', target: 'trade-board' }), 'friends')
  // always on
  assert.equal(m.moduleOfAction({ type: 'toggle-overlay' }), null)
  assert.equal(m.moduleOfAction({ type: 'clicks-back' }), null)
  assert.equal(m.moduleOfAction({ type: 'trigger-event', target: 'something-new' }), null)
})

test('switchboard: switched-off hotkeys are left out, safety keys stay', () => {
  const actions = [
    act({ type: 'copy-item', target: 'price-check' }, 'Ctrl + D'),
    act({ type: 'toggle-overlay' }, 'Shift + Space'),
    act({ type: 'clicks-back' }, 'Ctrl + Alt + Space'),
    act({ type: 'trigger-event', target: 'campaign-guide' }, 'Ctrl + H'),
    act({ type: 'paste-in-chat', text: '/hideout', send: true }, 'F5')
  ]
  assert.equal(m.filterActions(actions, undefined), actions)
  assert.equal(m.filterActions(actions, []), actions)
  const keys = m.filterActions(actions, m.presetOff('price')).map(a => a.shortcut)
  assert.deepEqual(keys, ['Ctrl + D', 'Shift + Space', 'Ctrl + Alt + Space'])
  const lev = m.filterActions(actions, m.presetOff('levelling')).map(a => a.shortcut)
  assert.deepEqual(lev, ['Ctrl + D', 'Shift + Space', 'Ctrl + Alt + Space', 'Ctrl + H', 'F5'])
})

test('switchboard: presets and the preset a list matches', () => {
  assert.deepEqual(m.presetOff('all'), [])
  assert.equal(m.matchingPreset(undefined), 'all')
  assert.equal(m.matchingPreset([]), 'all')
  for (const p of m.MODULE_PRESETS) assert.equal(m.matchingPreset(m.presetOff(p.id)), p.id)
  assert.deepEqual(m.presetOff('mapper'), ['levelling'])
  assert.deepEqual(m.presetOff('levelling'), ['scan', 'mapping'])
  assert.ok(!m.presetOff('price').includes('price'))
  assert.equal(m.presetOff('price').length, m.MODULE_IDS.length - 1)
  // order doesn't matter; a custom mix matches none
  assert.equal(m.matchingPreset([...m.presetOff('trader')].reverse()), 'trader')
  assert.equal(m.matchingPreset(['scan']), null)
})

test('switchboard: unknown or repeated ids are cleaned', () => {
  assert.deepEqual(m.cleanOff(['scan', 'scan', 'future-tool', 3, null]), ['scan'])
  assert.deepEqual(m.cleanOff(undefined), [])
  assert.deepEqual(m.cleanOff('scan'), [])
  assert.equal(m.moduleOn(['scan'], 'scan'), false)
  assert.equal(m.moduleOn(undefined, 'scan'), true)
})

// review item 11 (12 Dec 2026): a preset must not switch off the keys of the panels
// its own ready-made layout opens (Levelling lost Cheat sheets, Mapper lost Build,
// Tree map and Ctrl+P). Both games.
const PANEL_EVENT = { gear: ['pob-gear', 'open-pob'], guide: ['campaign-guide'], trades: ['trade-companion'], search: ['market-search'], board: ['trade-board'] }

test('switchboard: every preset keeps the keys of the panels its layout opens (PoE1 and PoE2)', () => {
  const withLayout = m.MODULE_PRESETS.filter(p => m.PRESET_LAYOUT[p.id])
  assert.deepEqual(withLayout.map(p => p.id).sort(), ['levelling', 'mapper', 'trader'])
  for (const p of withLayout) {
    const off = m.presetOff(p.id)
    for (const game of ['poe1', 'poe2']) {
      const layout = ap.presetLayout(m.PRESET_LAYOUT[p.id], game)
      const panels = layout.cols.flatMap(c => c.items.map(i => i.id))
      assert.ok(panels.length > 0)
      for (const id of panels) {
        const mods = [m.moduleOfPanel(id), m.moduleOfAction({ type: 'trigger-event', target: `panel:${id}` }),
          ...(PANEL_EVENT[id] ?? []).map(e => m.moduleOfAction({ type: 'trigger-event', target: e }))]
        for (const mod of mods) {
          assert.ok(mod === null || !off.includes(mod), `${p.id} preset (${game}): ${id} panel's key is in the ${mod} module, which it turns off`)
        }
      }
    }
  }
})

test('switchboard: the named keys stay on in their presets', () => {
  const keeps = (preset, action) => m.filterActions([act(action)], m.presetOff(preset)).length === 1
  assert.ok(keeps('levelling', { type: 'trigger-event', target: 'panel:cheats' }))
  assert.ok(keeps('levelling', { type: 'trigger-event', target: 'trade-companion' }))
  assert.ok(keeps('mapper', { type: 'trigger-event', target: 'pob-gear' }))
  assert.ok(keeps('mapper', { type: 'trigger-event', target: 'panel:tree' }))
  assert.ok(keeps('mapper', { type: 'trigger-event', target: 'open-pob' }))
  assert.ok(keeps('mapper', { type: 'trigger-event', target: 'panel:cheats' }))
  // Mapper still drops the Levelling guide, so it differs from Everything
  assert.ok(!keeps('mapper', { type: 'trigger-event', target: 'campaign-guide' }))
  assert.ok(!keeps('mapper', { type: 'trigger-event', target: 'panel:guide' }))
  assert.equal(m.moduleOfPanel('guide'), 'levelling')
  assert.equal(m.moduleOfPanel('pace'), null)
})

test('switchboard: lists saved before the Levelling guide module keep the guide off with Build', () => {
  assert.equal(m.upgradeModulesOff(undefined), undefined)
  assert.deepEqual(m.upgradeModulesOff([]), [])
  assert.deepEqual(m.upgradeModulesOff(['build']), ['build', 'levelling'])
  assert.deepEqual(m.upgradeModulesOff(['scan', 'mapping', 'trade']), ['scan', 'mapping', 'trade'])
  assert.deepEqual(m.upgradeModulesOff(['build', 'levelling', 'x']), ['build', 'levelling'])
  // the old Price check only list is the new one
  const oldPrice = m.MODULE_IDS.filter(id => id !== 'price' && id !== 'levelling')
  assert.equal(m.matchingPreset(m.upgradeModulesOff(oldPrice)), 'price')
  // and the old Trader list is the new Trader
  assert.equal(m.matchingPreset(m.upgradeModulesOff(['scan', 'build', 'mapping', 'filter'])), 'trader')
})

// UI review 13 Dec 2026: what turning a module off stops, named for the game being played
test('switchboard: off texts follow the game', () => {
  const item = m.MODULES.find(x => x.id === 'item')
  assert.match(m.moduleOffText(item, 'poe1'), /Craft of Exile/)
  assert.doesNotMatch(m.moduleOffText(item, 'poe2'), /Craft of Exile/)
  const patch = m.MODULES.find(x => x.id === 'patch')
  assert.equal(m.moduleOffText(patch, 'poe2'), patch.off)
})
