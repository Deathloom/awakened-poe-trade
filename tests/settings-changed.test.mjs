// Deathloom fork (idea 31): "Changed from default" in Settings
import test from 'node:test'
import assert from 'node:assert/strict'

const s = await import('./.build/settings-changed.mjs')

const defaults = {
  configVersion: 18,
  fontSize: 16,
  appearance: { theme: 'default', density: 'normal' },
  commands: [{ text: '/hideout' }],
  widgets: [
    { wmId: 1, wmType: 'price-check', wmPos: 'tl', showSeller: false, hotkey: 'Ctrl + D' },
    { wmId: 2, wmType: 'image-strip', images: [] }
  ]
}

test('lists only what differs from the defaults', () => {
  const cfg = structuredClone(defaults)
  cfg.configVersion = 21
  cfg.fontSize = 18
  cfg.appearance.density = 'compact'
  cfg.cardFontSize = 0 // not in the defaults and empty: not a change
  cfg.accountName = 'me' // not in the defaults and set: a change
  cfg.widgets[0].wmPos = 'br' // where a panel sits is not a setting
  cfg.widgets[0].showSeller = true
  cfg.widgets.push({ wmId: 3, wmType: 'image-strip', images: [1] }) // several strips: skipped
  const paths = s.changedSettings(cfg, defaults).map(c => c.path)
  assert.deepEqual(paths.sort(), ['accountName', 'appearance.density', 'fontSize', 'widgets.price-check.showSeller'])
})

test('nothing changed on a fresh config', () => {
  assert.deepEqual(s.changedSettings(structuredClone(defaults), defaults), [])
})

test('places each change on the page that names it', () => {
  const sources = new Map([
    ['general', "configModelValue(() => props.config, 'fontSize')"],
    ['price', "findWidget('price-check', props.config); configModelValue(() => w.value, 'showSeller')"],
    ['hotkeys', "w.value.showSellerX"]
  ])
  const changes = [
    { path: 'fontSize', key: 'fontSize' },
    { path: 'widgets.price-check.showSeller', key: 'showSeller', widget: 'price-check' },
    { path: 'zzz', key: 'zzz' }
  ]
  const m = s.changesByPage(changes, sources)
  assert.deepEqual(m.get('general').map(c => c.key), ['fontSize'])
  assert.deepEqual(m.get('price').map(c => c.key), ['showSeller'])
  assert.equal(m.has('hotkeys'), false)
  assert.deepEqual(m.get('').map(c => c.key), ['zzz'])
  assert.equal(s.settingName('chaosPriceThreshold'), 'chaos price threshold')
})
