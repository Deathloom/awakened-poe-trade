// Deathloom fork (N19): overlay position presets.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/layout-presets.mjs')

function cfg () {
  return {
    widgets: [
      { wmId: 1, wmType: 'menu', anchor: { pos: 'tc', x: 50, y: 0 } },
      { wmId: 2, wmType: 'price-check' },
      { wmId: 3, wmType: 'timer', anchor: { pos: 'cc', x: 40, y: 40 } }
    ],
    pob: { hud: { pos: { guide: { x: 10, y: 90 }, trades: { x: 10, y: 420 } }, dims: { guide: { w: 300, h: 200 } } } }
  }
}

test('layout presets: capture, move, apply back', () => {
  const c = cfg()
  const p = m.capturePreset(c, '  Main  ', m.screenLabel(2560, 1440), 5)
  assert.equal(p.name, 'Main')
  assert.equal(p.screen, '2560×1440')
  assert.equal(p.widgets.length, 2)
  c.widgets[0].anchor.x = 99
  c.pob.hud.pos.guide = { x: 500, y: 500 }
  c.pob.hud.dims = {}
  c.widgets = c.widgets.filter(w => w.wmId !== 3)
  const moved = m.applyPreset(c, p)
  assert.equal(c.widgets[0].anchor.x, 50)
  assert.deepEqual(c.pob.hud.pos.guide, { x: 10, y: 90 })
  assert.deepEqual(c.pob.hud.dims, { guide: { w: 300, h: 200 } })
  assert.equal(moved, 3)
  // the preset is a copy, not the live objects
  c.widgets[0].anchor.x = 1
  assert.equal(p.widgets[0].anchor.x, 50)
})

test('layout presets: read, save by name, this screen first', () => {
  const a = m.capturePreset(cfg(), 'A', '1920×1080', 1)
  const b = m.capturePreset(cfg(), 'B', '2560×1440', 2)
  let list = m.savePreset(m.savePreset([], a), b)
  assert.deepEqual(list.map(p => p.name), ['B', 'A'])
  list = m.savePreset(list, { ...a, at: 3 })
  assert.deepEqual(list.map(p => p.name), ['A', 'B'])
  assert.deepEqual(m.sortForScreen(list, '2560×1440').map(p => p.name), ['B', 'A'])
  assert.deepEqual(m.readPresets('x'), [])
  const read = m.readPresets([null, { name: 'x' }, { ...a, widgets: [{ wmId: 'bad' }, ...a.widgets], hudPos: { guide: { x: 'no' } } }])
  assert.equal(read.length, 1)
  assert.equal(read[0].widgets.length, 2)
  assert.deepEqual(read[0].hudPos, {})
})
