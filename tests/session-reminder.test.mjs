// Deathloom fork (22 Dec ideas, #15): break reminder (session-reminder.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const r = await import('./.build/session-reminder.mjs')
const H = 3600_000

test('off unless hours are set; odd values read as off', () => {
  assert.deepEqual(r.parseReminder(null), { hours: 0, start: 0, shown: 0 })
  assert.equal(r.parseReminder('{"hours":7}').hours, 0)
  assert.equal(r.parseReminder('{"hours":2,"start":5,"shown":1}').shown, 1)
  assert.equal(r.reminderDue({ hours: 0, start: 0, shown: 0 }, 1, 10 * H).due, false)
})

test('due once per span of play, counted again for a new session', () => {
  const st = { hours: 2, start: 100, shown: 0 }
  assert.equal(r.reminderDue(st, 100, 1.9 * H).due, false)
  assert.deepEqual(r.reminderDue(st, 100, 2.1 * H), { due: true, spans: 1 })
  assert.equal(r.reminderDue({ ...st, shown: 1 }, 100, 3.9 * H).due, false)
  assert.deepEqual(r.reminderDue({ ...st, shown: 1 }, 100, 4 * H), { due: true, spans: 2 })
  // a new session (other start) starts counting again
  assert.deepEqual(r.reminderDue({ ...st, shown: 3 }, 999, 2 * H), { due: true, spans: 1 })
})

test('text says how long in plain words', () => {
  assert.match(r.reminderText(2 * H + 5 * 60_000), /^You've played for 2 h 5 min this session/)
  assert.match(r.reminderText(3 * H), /for 3 h this session/)
  assert.match(r.reminderText(45 * 60_000), /for 45 min this session/)
})
