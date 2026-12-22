// Deathloom fork (22 Dec 2026): the AppData folders move from "Loot Goblin" to Orbhoarder
// once; nothing is copied or deleted, and a move that can't happen keeps the old folder in use.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const af = await import('./.build/app-folders.mjs')
const tmp = () => mkdtempSync(join(tmpdir(), 'oh-folders-'))
const hasData = (dir) => af.userDataHasData(dir)

test('app folders: the old folder is renamed, with everything in it', () => {
  const p = tmp()
  mkdirSync(join(p, 'Loot Goblin', 'apt-data'), { recursive: true })
  writeFileSync(join(p, 'Loot Goblin', 'apt-data', 'config.json'), '{"a":1}')
  assert.equal(af.moveAppFolder(p, hasData), 'moved')
  assert.equal(existsSync(join(p, 'Loot Goblin')), false)
  assert.equal(readFileSync(join(p, 'Orbhoarder', 'apt-data', 'config.json'), 'utf8'), '{"a":1}')
  // second start: nothing left to do
  assert.equal(af.moveAppFolder(p, hasData), 'none')
})

test('app folders: an empty new folder is set aside; one with data wins and the old one stays', () => {
  const p = tmp()
  mkdirSync(join(p, 'Loot Goblin', 'apt-data'), { recursive: true })
  mkdirSync(join(p, 'Orbhoarder', 'Crashpad'), { recursive: true })
  assert.equal(af.moveAppFolder(p, hasData, undefined, 42), 'moved')
  assert.ok(existsSync(join(p, 'Orbhoarder', 'apt-data')))
  assert.ok(existsSync(join(p, 'Orbhoarder.empty-42', 'Crashpad')))

  const q = tmp()
  mkdirSync(join(q, 'Loot Goblin', 'apt-data'), { recursive: true })
  mkdirSync(join(q, 'Orbhoarder', 'apt-data'), { recursive: true })
  assert.equal(af.moveAppFolder(q, hasData), 'kept-new')
  assert.ok(existsSync(join(q, 'Loot Goblin', 'apt-data')))
})

test('app folders: a rename that fails reports failed and leaves the old folder', () => {
  const p = tmp()
  mkdirSync(join(p, 'Loot Goblin'), { recursive: true })
  const locked = { existsSync, readdirSync, renameSync: () => { throw new Error('EBUSY') } }
  assert.equal(af.moveAppFolder(p, hasData, locked), 'failed')
  assert.ok(existsSync(join(p, 'Loot Goblin')))
})

test('app folders: the PoB copy is found in the new folder, else the old one', () => {
  const l = tmp()
  assert.equal(af.appLocalDir(l, 'PathOfBuilding'), join(l, 'Orbhoarder', 'PathOfBuilding'))
  mkdirSync(join(l, 'Loot Goblin', 'PathOfBuilding'), { recursive: true })
  assert.equal(af.appLocalDir(l, 'PathOfBuilding'), join(l, 'Loot Goblin', 'PathOfBuilding'))
  mkdirSync(join(l, 'Orbhoarder', 'PathOfBuilding'), { recursive: true })
  assert.equal(af.appLocalDir(l, 'PathOfBuilding'), join(l, 'Orbhoarder', 'PathOfBuilding'))
})
