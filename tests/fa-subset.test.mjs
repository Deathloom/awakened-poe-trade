// Deathloom fork (17 Dec 2026): the app ships a Font Awesome subset
// (renderer/src/assets/fa-subset.css) instead of all of Font Awesome. This fails
// when an icon used in the code is missing from it: run node tools/fa-subset.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build, OUT, usedNames } from '../tools/fa-subset.mjs'

test('fa-subset.css is current with the icons the code uses', () => {
  assert.equal(readFileSync(OUT, 'utf8'), build(), 'stale: run node tools/fa-subset.mjs')
})

test('icons the code uses are in the subset, unused ones are not', () => {
  const css = readFileSync(OUT, 'utf8')
  const used = usedNames()
  for (const name of ['fa-chess-rook', 'fa-clipboard-list', 'fa-discord', 'fa-github']) {
    if (used.has(name)) assert.match(css, new RegExp(`\\.${name}\\b`))
  }
  assert.doesNotMatch(css, /\.fa-hooli\b/)
  assert.doesNotMatch(css, /\.ttf/)
})
