// Deathloom fork (11 Dec 2026): PoE1 mode opens PoE1's Path of Building, PoE2 mode opens
// PoB-PoE2 (a PoE2 build in PoE1's PoB fails with "'PathOfBuilding' root element missing").
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const { pobFor, pobGame } = await import('./.build/pob-target.mjs')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('pobFor: PoE1 -> PoE1 PoB, PoE2 -> PoB-PoE2, anything else -> PoE1 PoB', () => {
  assert.equal(pobFor('poe1'), 'pob1')
  assert.equal(pobFor('poe2'), 'pob2')
  assert.equal(pobFor(undefined), 'pob1')
  assert.equal(pobFor('POE2'), 'pob1')
})

test('pobGame: the game window you are on wins over the saved game', () => {
  assert.equal(pobGame('poe2', 'poe1'), 'poe2')
  assert.equal(pobGame('poe1', 'poe2'), 'poe1')
  assert.equal(pobGame(undefined, 'poe2'), 'poe2')
  assert.equal(pobGame(undefined, 'poe1'), 'poe1')
})

test('main.ts: every PoB start for a game goes through pobFor', () => {
  const lines = readFileSync(join(root, 'main/src/main.ts'), 'utf8').split(/\r?\n/)
  const starts = lines.map((l, i) => i).filter(i => /tray\.openPob\(|pob2\.open(Build)?\(/.test(lines[i]) && !/tray\.openPob2 =/.test(lines[i]))
  assert.ok(starts.length >= 3, 'expected the open-pob action and the hotkey')
  for (const i of starts) {
    assert.ok(/pobFor\(/.test(lines[i]) || /pobFor\(/.test(lines[i - 1]), `main.ts:${i + 1} starts a PoB without pobFor: ${lines[i].trim()}`)
  }
})

test('main.ts: the build panel\'s "Open in Path of Building" can reach PoB-PoE2', () => {
  const src = readFileSync(join(root, 'main/src/main.ts'), 'utf8')
  const handler = src.slice(src.indexOf("e.action === 'open-pob'"), src.indexOf("e.action === 'open-window-view'"))
  assert.match(handler, /pob2\.openBuild\(file\)/)
  assert.match(handler, /tray\.openPob\(file\)/)
})
