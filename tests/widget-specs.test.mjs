// Deathloom fork (review item 8): the overlay widget specs live apart from their
// components, so Config.ts builds the default widgets without loading them.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const specs = await import('./.build/widget-specs.mjs')
const defs = await import('./.build/panel-defs.mjs')

// the order the overlay registered its widgets in before the split (the default
// settings number the widgets in this order)
const CORE_ORDER = [
  'menu', 'settings', 'stash-search', 'price-check', 'item-check',
  'image-strip', 'delve-grid', 'pob-gear', 'trade-companion', 'campaign-guide',
  'market-history', 'setup-guide', 'market-search', 'trade-board', 'zone-sheet',
  'death-recap', 'level-ping', 'tree-overlay', 'essence-scan', 'conquerors-card', 'hideout-news',
  'coach-card'
]
const PANEL_TYPES = defs.EXTRA_PANELS.filter(p => p.widget).map(p => p.widget)

test('every widget type once, core widgets first in the old order, then the panels', () => {
  const types = specs.WIDGET_SPECS.map(s => s.type)
  assert.deepEqual(types, [...CORE_ORDER, ...PANEL_TYPES])
  assert.equal(new Set(types).size, types.length)
})

test('every spec can make its widgets', () => {
  for (const s of specs.WIDGET_SPECS) {
    if (s.instances === 'single') assert.equal(typeof s.initInstance, 'function', s.type)
    else assert.equal(typeof s.defaultInstances, 'function', s.type)
  }
})

test('default widgets: numbered 1, 2, 3… in spec order, each of its own type', () => {
  const list = specs.defaultWidgets()
  assert.deepEqual(list.map(w => w.wmId), list.map((_, i) => i + 1))
  for (const w of list) assert.ok(specs.WIDGET_SPECS.some(s => s.type === w.wmType), w.wmType)
  // one of each single widget, the two default stash searches
  assert.equal(list.filter(w => w.wmType === 'stash-search').length, 2)
  assert.equal(list.filter(w => w.wmType === 'price-check').length, 1)
  assert.equal(list.filter(w => w.wmType === 'image-strip').length, 1)
  assert.equal(list.length, specs.WIDGET_SPECS.length + 1)
  assert.deepEqual(list.slice(0, 5).map(w => w.wmType), ['menu', 'settings', 'stash-search', 'stash-search', 'price-check'])
  // the PoE1 Item search widget was removed (22 Dec 2026)
  assert.ok(!list.some(w => w.wmType === 'item-search'))
})

test('default widgets are fresh objects each time (settings edits never leak into the defaults)', () => {
  const a = specs.defaultWidgets()
  const b = specs.defaultWidgets()
  a[0].wmTitle = 'changed'
  assert.notEqual(b[0].wmTitle, 'changed')
  assert.notEqual(a[0], b[0])
})

test('a custom spec list', () => {
  const list = specs.defaultWidgets([
    { type: 'a', instances: 'single', initInstance: () => ({ wmId: 0, wmType: 'a', wmTitle: '', wmWants: 'hide', wmZorder: null, wmFlags: [] }) },
    { type: 'b', instances: 'multi' },
    { type: 'c', instances: 'multi', defaultInstances: () => [1, 2].map(() => ({ wmId: 0, wmType: 'c', wmTitle: '', wmWants: 'hide', wmZorder: null, wmFlags: [] })) }
  ])
  assert.deepEqual(list.map(w => [w.wmType, w.wmId]), [['a', 1], ['c', 2], ['c', 3]])
})

test('panel widgets: hidden, see-through, spread out', () => {
  const panels = specs.panelWidgetSpecs()
  assert.deepEqual(panels.map(s => s.type), PANEL_TYPES)
  const w = panels[1].initInstance()
  assert.equal(w.wmType, PANEL_TYPES[1])
  assert.equal(w.wmWants, 'hide')
  assert.deepEqual(w.wmFlags, ['invisible-on-blur'])
  assert.deepEqual(w.anchor, { pos: 'tc', x: 44, y: 14 })
})
