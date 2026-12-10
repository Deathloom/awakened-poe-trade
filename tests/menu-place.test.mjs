// Deathloom fork (10 Dec 2026): "⋯" menus open fully visible (UiMenu.vue)
import test from 'node:test'
import assert from 'node:assert/strict'

const { placeMenu } = await import('./.build/menu-place.mjs')
const view = { width: 1000, height: 600 }
const btn = (top, left = 500) => ({ top, bottom: top + 20, left, right: left + 20 })

test('menu opens below the button when it fits', () => {
  const p = placeMenu(btn(100), { width: 200, height: 120 }, view, true)
  assert.equal(p.top, 124)
  assert.equal(p.left, 320)
  assert.ok(p.maxHeight >= 120)
})

test('menu flips above near the bottom of the window (the cut-off price menu)', () => {
  const p = placeMenu(btn(540), { width: 200, height: 120 }, view, true)
  assert.equal(p.top, 540 - 4 - 120)
  assert.ok(p.maxHeight >= 120, 'whole list visible, no scrolling')
})

test('menu stays inside the window sideways', () => {
  assert.equal(placeMenu(btn(100, 2), { width: 200, height: 50 }, view, true).left, 4)
  assert.equal(placeMenu(btn(100, 950), { width: 200, height: 50 }, view, false).left, 1000 - 4 - 200)
})

test('a list taller than the window scrolls inside itself, on the roomier side', () => {
  const p = placeMenu(btn(400), { width: 200, height: 900 }, view, false)
  assert.ok(p.top >= 0)
  assert.equal(p.maxHeight, 400 - 4 - 4)
})

test('a menu wider than a narrow window is capped to the window', () => {
  const p = placeMenu(btn(100, 100), { width: 192, height: 50 }, { width: 180, height: 600 }, true)
  assert.equal(p.left, 4)
  assert.equal(p.maxWidth, 172)
  assert.ok(p.left + Math.min(192, p.maxWidth) <= 176)
})
