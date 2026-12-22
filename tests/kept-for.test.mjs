// Deathloom fork (100 ideas #68): items kept for a friend.
import test from 'node:test'
import assert from 'node:assert/strict'

const k = await import('./.build/kept-for.mjs')

test('kept for a friend: add, clean, group, remove, read back', () => {
  let list = k.addKept([], '  Tabula   Rasa ', 'Bo', 'for his league start', 1000)
  list = k.addKept(list, 'Divine Orb', 'bo', '', 2000)
  list = k.addKept(list, 'Goldrim', 'Al', '', 3000)
  assert.equal(list[0].item, 'Goldrim', 'newest first')
  assert.equal(list[2].item, 'Tabula Rasa', 'spaces cleaned')
  assert.equal(k.addKept(list, '', 'Bo', '', 1).length, 3, 'no item: refused')
  assert.equal(k.addKept(list, 'X', ' ', '', 1).length, 3, 'no friend: refused')
  const groups = k.keptByFriend(list)
  assert.deepEqual(groups.map(g => [g.friend, g.items.length]), [['bo', 2], ['Al', 1]], 'same friend whatever the case')
  assert.deepEqual(k.parseKept(JSON.stringify(list)), list)
  assert.deepEqual(k.parseKept('{"x":1}'), [])
  assert.deepEqual(k.parseKept(JSON.stringify([{ id: 'a', item: 'x' }, null])), [], 'no friend: dropped')
  const fewer = k.removeKept(list, list[0].id)
  assert.equal(fewer.length, 2)
  assert.equal(k.keptWhisper('BoChar', fewer), '@BoChar I kept Divine Orb, Tabula Rasa for you, want me to invite you?')
  let full = []
  for (let i = 0; i < k.MAX_KEPT + 3; i++) full = k.addKept(full, `i${i}`, 'f', '', i + 1)
  assert.equal(full.length, k.MAX_KEPT, 'the list stops at the limit')
})
