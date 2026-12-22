// Deathloom fork (22 Dec 2026): the friends features were removed (Discord sign-in and
// build sync stay). What they kept on this PC and in your own builds folder is cleared once.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const fc = await import('./.build/friends-cleanup.mjs')
const gc = await import('./.build/group-files-cleanup.mjs')
const sn = await import('./.build/shopping-names.mjs')

function store (init = {}) {
  const m = new Map(Object.entries(init))
  return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)) }, removeItem: k => { m.delete(k) } }
}

test('friends cleanup: clears the removed features\' keys for both games, once, and keeps the rest', () => {
  const s = store({
    'deathloom.goal-board.v1': '{}',
    'deathloom.goal-board.v1.poe2': '{}',
    'deathloom.group-share.v1': '{}',
    'orbhoarder-local.kept-for.v1': '[]',
    'orbhoarder-local.best-drops.v1.poe2': '[]',
    // kept: the Shopping list names (price check flag) and anything else
    'deathloom.board-wants.v1': '{"names":["Tabula Rasa"]}',
    'deathloom.watchlist.v1': '[]'
  })
  assert.equal(fc.dropFriendsData(s), 5)
  assert.equal(s.getItem('deathloom.goal-board.v1'), null)
  assert.equal(s.getItem('deathloom.goal-board.v1.poe2'), null)
  assert.equal(s.getItem('orbhoarder-local.best-drops.v1.poe2'), null)
  assert.equal(s.getItem('deathloom.board-wants.v1'), '{"names":["Tabula Rasa"]}')
  assert.equal(s.getItem('deathloom.watchlist.v1'), '[]')
  assert.ok(s.getItem(fc.FRIENDS_CLEANUP_KEY))
  // once only: a key written later (an older window) stays until the next version clears it
  s.setItem('deathloom.group-share.v1', '{}')
  assert.equal(fc.dropFriendsData(s), 0)
  assert.equal(s.getItem('deathloom.group-share.v1'), '{}')
  assert.ok(fc.removedKeys().includes('deathloom.board-ping.v1.poe2'))
  // cut list (22 Dec 2026): Loot split, Crafting costs, the Trade site tab's saved searches
  for (const k of ['deathloom.loot-split.v1', 'deathloom.craft-cost.v1', 'deathloom.trade-saved.v1.poe2']) assert.ok(fc.removedKeys().includes(k), k)
})

test('shopping names: the price check flag\'s list survives the board\'s removal', () => {
  assert.equal(sn.SHOPPING_NAMES_KEY, 'deathloom.board-wants.v1')
  assert.deepEqual(sn.parseWants('{"names":["A",3,""]}'), ['A'])
  assert.deepEqual(sn.parseWants('nope'), [])
  assert.equal(sn.normName('Superior  Multistrike Support!'), 'multistrike support')
})

test('group files cleanup: only your own files with our header, never a friend\'s', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'orb-gfc-'))
  try {
    const mine = join(dir, 'Gerhard', 'Orbhoarder')
    const friend = join(dir, 'Ann', 'Orbhoarder')
    mkdirSync(mine, { recursive: true })
    mkdirSync(friend, { recursive: true })
    writeFileSync(join(mine, 'race.txt'), '# Orbhoarder group file: shared\n{"level":1}\n')
    writeFileSync(join(mine, 'drops.txt'), '# Orbhoarder group file: shared\n{}\n')
    // not ours: left alone
    writeFileSync(join(mine, 'watch.txt'), 'my own notes\n')
    writeFileSync(join(friend, 'race.txt'), '# Orbhoarder group file: shared\n{}\n')
    assert.equal(await gc.removeOldGroupFiles(dir, 'Gerhard'), 2)
    assert.ok(!existsSync(join(mine, 'race.txt')))
    assert.ok(existsSync(join(mine, 'watch.txt')), 'a file without our header stays')
    assert.ok(existsSync(join(friend, 'race.txt')), "a friend's folder is never touched")
    assert.equal(await gc.removeOldGroupFiles(dir, 'Gerhard'), 0)
    // bad player names do nothing
    assert.deepEqual(gc.oldGroupFiles(dir, '../Ann'), [])
    assert.deepEqual(gc.oldGroupFiles('', 'Gerhard'), [])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
