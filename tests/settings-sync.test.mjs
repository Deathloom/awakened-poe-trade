// Deathloom fork (1 Jan 2027, idea H7): settings sync (ipc/settings-sync.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { syncableSettings, mergeSynced, checkSettingsText } = await import('./.build/settings-sync.mjs')

const here = {
  leagueId: 'Standard', clientLog: 'C:\\PoE\\logs\\Client.txt', gameConfig: 'D:\\x.ini', windowTitle: 'Path of Exile',
  pob: { updateChannel: 'testing', settingsSync: true },
  widgets: [
    { wmId: 1, wmType: 'price-check', showRateLimitState: false, anchor: { pos: 'tl', x: 10, y: 20 } },
    { wmId: 7, wmType: 'timer', anchor: { pos: 'br', x: 90, y: 90 } }
  ]
}

test('what goes up: no folders, window title, panel places or the sync switch', () => {
  const s = syncableSettings(here)
  assert.equal(s.clientLog, undefined)
  assert.equal(s.gameConfig, undefined)
  assert.equal(s.windowTitle, undefined)
  assert.equal(s.pob.settingsSync, undefined)
  assert.equal(s.pob.updateChannel, 'testing')
  assert.deepEqual(s.widgets[0], { wmId: 1, wmType: 'price-check', showRateLimitState: false })
  assert.equal(here.clientLog, 'C:\\PoE\\logs\\Client.txt') // the original is untouched
})

test('a load keeps this PC\'s folders, places, switch and its own panels', () => {
  const other = {
    leagueId: 'Mercenaries', clientLog: 'E:\\other.txt', pob: { updateChannel: 'stable', settingsSync: false },
    widgets: [{ wmId: 1, wmType: 'price-check', showRateLimitState: true, anchor: { pos: 'tr', x: 0, y: 0 } }]
  }
  const m = mergeSynced(here, other)
  assert.equal(m.leagueId, 'Mercenaries')
  assert.equal(m.clientLog, 'C:\\PoE\\logs\\Client.txt')
  assert.equal(m.windowTitle, 'Path of Exile')
  assert.deepEqual(m.pob, { updateChannel: 'stable', settingsSync: true })
  assert.deepEqual(m.widgets[0], { wmId: 1, wmType: 'price-check', showRateLimitState: true, anchor: { pos: 'tl', x: 10, y: 20 } })
  assert.deepEqual(m.widgets[1], here.widgets[1])
})

test('only sensible settings text is accepted', () => {
  assert.equal(checkSettingsText(''), null)
  assert.equal(checkSettingsText('[1]'), null)
  assert.equal(checkSettingsText('{"widgets":3}'), null)
  assert.equal(checkSettingsText('x'.repeat(600 * 1024)), null)
  assert.deepEqual(checkSettingsText('{"widgets":[]}'), { widgets: [] })
})
