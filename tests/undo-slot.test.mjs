// Deathloom fork (backlog #9): undo toast slot.
import test from 'node:test'
import assert from 'node:assert/strict'

const { UndoSlot, UNDO_MS } = await import('./.build/undo-slot.mjs')

function fake () {
  let t = 1000
  const timers = new Map()
  let n = 0
  const seen = []
  const slot = new UndoSlot((o) => { seen.push(o), () => t }, () => t,
    (fn, ms) => { const id = ++n; timers.set(id, { fn, at: t + ms }); return id },
    (id) => { timers.delete(id) })
  return {
    slot,
    seen,
    advance (ms) { t += ms; for (const [id, x] of [...timers]) if (x.at <= t) { timers.delete(id); x.fn() } }
  }
}

test('undo runs once within 10 s', () => {
  const f = fake()
  let undone = 0
  f.slot.offer('Cleared', () => { undone++ })
  assert.equal(f.slot.view().text, 'Cleared')
  f.advance(UNDO_MS - 1)
  assert.equal(f.slot.take(), true)
  assert.equal(undone, 1)
  assert.equal(f.slot.take(), false)
  assert.equal(undone, 1)
  assert.equal(f.slot.view(), null)
})

test('offer goes away after 10 s', () => {
  const f = fake()
  let undone = 0
  f.slot.offer('Cleared', () => { undone++ })
  f.advance(UNDO_MS)
  assert.equal(f.slot.view(), null)
  assert.equal(f.slot.take(), false)
  assert.equal(undone, 0)
  assert.equal(f.seen.at(-1), null)
})

test('a newer offer replaces the older one', () => {
  const f = fake()
  const done = []
  const a = f.slot.offer('A', () => done.push('A'))
  f.slot.offer('B', () => done.push('B'))
  assert.equal(f.slot.take(a), false)
  assert.equal(f.slot.take(), true)
  assert.deepEqual(done, ['B'])
})

test('dismiss only closes its own offer', () => {
  const f = fake()
  const a = f.slot.offer('A', () => {})
  const b = f.slot.offer('B', () => {})
  f.slot.dismiss(a)
  assert.equal(f.slot.view().id, b)
  f.slot.dismiss(b)
  assert.equal(f.slot.view(), null)
})
