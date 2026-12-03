// Deathloom fork (W15): module Switchboard, its presets and the hotkey filter.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/modules.mjs')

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
  assert.equal(m.moduleOfAction({ type: 'trigger-event', target: 'stopwatch-reset:4' }), 'mapping')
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
  assert.deepEqual(m.presetOff('mapper'), ['build'])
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
