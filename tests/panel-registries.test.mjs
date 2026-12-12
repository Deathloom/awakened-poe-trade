// Deathloom fork (audit 3 Dec, item 15): the panel lists in panel-names.ts,
// panel-defs.ts, panels.ts and all-panels.ts must agree, so a new panel
// can't be added to one and forgotten in another.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const names = await import('./.build/panel-names.mjs')
const defs = await import('./.build/panel-defs.mjs')
const where = await import('./.build/panels-where.mjs')
const all = await import('./.build/all-panels.mjs')

const NAMED = Object.keys(names.PANEL_NAMES)
// panels with their own overlay widget (not drawn by WidgetPanel.vue)
const OWN_WIDGET = new Set(['guide', 'gear', 'trades'])

test('every named panel has a hint', () => {
  for (const k of NAMED) assert.ok(names.PANEL_HINTS[k], `hint for ${k}`)
  for (const k of Object.keys(names.PANEL_HINTS)) assert.ok(k in names.PANEL_NAMES, `stale hint ${k}`)
})

test('overlay / HUD panels (panel-defs.ts) match the named panels', () => {
  const extra = defs.EXTRA_PANELS.map(p => p.panel)
  assert.equal(new Set(extra).size, extra.length, 'each panel once')
  for (const p of defs.EXTRA_PANELS) {
    assert.ok(p.panel in names.PANEL_NAMES, `named: ${p.panel}`)
    assert.equal(p.label, names.PANEL_NAMES[p.panel], p.panel)
  }
  const widgets = defs.PANEL_WIDGET_TYPES
  assert.equal(new Set(widgets).size, widgets.length, 'widget types unique')
  for (const k of NAMED) assert.ok(OWN_WIDGET.has(k) || extra.includes(k), `${k} in EXTRA_PANELS`)
  for (const k of OWN_WIDGET) assert.ok(!extra.includes(k), `${k} has its own widget`)
})

test('Where panels show (panels.ts) lists every offered panel', () => {
  const keys = where.PANELS.map(p => p.key)
  assert.equal(new Set(keys).size, keys.length)
  for (const p of where.PANELS) {
    assert.ok(p.key in names.PANEL_NAMES, `named: ${p.key}`)
    assert.equal(p.label, names.PANEL_NAMES[p.key], p.key)
  }
  for (const k of NAMED) assert.ok(defs.MERGED_PANELS.has(k) || keys.includes(k), `${k} in PANELS`)
})

test('All tab (all-panels.ts) has every offered panel, by its one name', () => {
  const ids = new Set(all.ALL_PANELS.map(p => p.id))
  for (const k of NAMED) assert.ok(defs.MERGED_PANELS.has(k) || ids.has(k), `${k} in ALL_PANELS`)
  for (const p of all.ALL_PANELS) {
    if (!p.settingsKey) continue
    assert.ok(p.settingsKey in names.PANEL_NAMES, `settingsKey ${p.settingsKey}`)
    assert.equal(p.label, names.PANEL_NAMES[p.settingsKey], p.id)
  }
})
