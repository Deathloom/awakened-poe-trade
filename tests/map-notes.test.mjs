// Deathloom fork (22 Dec ideas, #12): notes per map (map-notes.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const m = await import('./.build/map-notes.mjs')

test('set, change and remove a note; text cleaned and capped', () => {
  let n = m.setNote({}, 'Strand', '  great\nlayout  ', 1)
  assert.deepEqual(n, { Strand: { text: 'great layout', at: 1 } })
  n = m.setNote(n, 'Strand', 'x'.repeat(300), 2)
  assert.equal(n.Strand.text.length, 120)
  assert.deepEqual(m.setNote(n, 'Strand', '   ', 3), {})
  assert.deepEqual(m.setNote(n, '__proto__', 'bad', 3), n)
})

test('keeps the newest 200 and drops junk when read', () => {
  let n = {}
  for (let i = 0; i < 205; i++) n = m.setNote(n, `Map${i}`, 'note', i)
  assert.equal(Object.keys(n).length, 200)
  assert.ok(!('Map0' in n) && 'Map204' in n)
  assert.deepEqual(m.parseNotes('{"A":{"text":"ok","at":5},"B":{"text":""},"C":null,"D":{"text":"no time"}}'), { A: { text: 'ok', at: 5 }, D: { text: 'no time', at: 0 } })
  assert.deepEqual(m.parseNotes('oops'), {})
})
