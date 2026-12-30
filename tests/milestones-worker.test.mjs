// Deathloom fork (30 Dec 2026): opt-in milestone posts on the login service (worker/src/v2/milestones.js)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { d1 } from './d1-shim.mjs'
import { safeName, cleanMilestone, queueMilestone, removeMilestones, claimRole, milestoneLine, normaliseClaim, MILESTONES, PER_DAY, cleanDrop, queueDrop, dropLine, DROPS_PER_DAY } from '../worker/src/v2/milestones.js'

const NOW = 1_800_000_000_000
const A = 'a_AAAAAAAAAAAAAAAAAAAAAAAAAA'

test('only allowlisted milestones, games, leagues, classes and plain names', () => {
  assert.throws(() => cleanMilestone({ key: 'level-999', game: 'poe1', league: 'Covens' }), /Unknown/)
  assert.throws(() => cleanMilestone({ key: '__proto__', game: 'poe1', league: 'Covens' }), /Unknown/)
  assert.throws(() => cleanMilestone({ key: 'level-90', game: 'poe3', league: 'Covens' }), /game/)
  assert.throws(() => cleanMilestone({ key: 'battles-10', game: 'poe1', league: 'Covens' }), /other game/)
  assert.throws(() => cleanMilestone({ key: 'level-90', game: 'poe1', league: '<script>' }), /league/)
  const r = cleanMilestone({ key: 'level-90', game: 'poe1', league: 'Covens', cls: 'Hacker', name: '@everyone **Bob**' })
  assert.equal(r.cls, null)
  assert.equal(r.name, 'everyone Bob')
  assert.equal(cleanMilestone({ key: 'level-90', game: 'poe1', league: 'Covens', role: true }).role, false, 'level 90 has no role')
  assert.equal(cleanMilestone({ key: 'level-100', game: 'poe1', league: 'Covens', role: true }).role, true)
  // code review 30 Dec: the service can't check a test build, so Testers is never claimable
  assert.equal(cleanMilestone({ key: 'tester', game: 'poe1', league: 'Covens', role: true }).role, false)
})

test('queue: once per milestone and league, a daily cap, a claim code only when asked', async () => {
  const db = d1()
  assert.deepEqual(await queueMilestone(db, A, { key: 'level-90', game: 'poe1', league: 'Covens' }, NOW), { queued: true })
  assert.deepEqual(await queueMilestone(db, A, { key: 'level-90', game: 'poe1', league: 'Covens' }, NOW), { queued: false, reason: 'already posted' })
  const withRole = await queueMilestone(db, A, { key: 'level-100', game: 'poe1', league: 'Covens', role: true }, NOW)
  assert.match(withRole.claim, /^[2-9B-Z]{4}-[2-9B-Z]{4}$/)
  const rows = await db.prepare('SELECT * FROM milestones ORDER BY id').all()
  assert.equal(rows.results.length, 2)
  assert.ok(rows.results.every(r => r.status === 'queued' && r.claim_user === null))
  assert.ok(!JSON.stringify(rows.results).includes(withRole.claim), 'only the hash is stored')
  for (let k = 0; k < PER_DAY; k++) { try { await queueMilestone(db, A, { key: 'maps-100', game: 'poe1', league: 'L' + k }, NOW) } catch {} }
  await assert.rejects(queueMilestone(db, A, { key: 'maps-500', game: 'poe1', league: 'Covens' }, NOW), /Enough/)
})

test('/claim: the code works once and keeps the Discord id only for the role', async () => {
  const db = d1()
  const { claim } = await queueMilestone(db, A, { key: 'maps-1000', game: 'poe2', league: 'Conquerors', role: true }, NOW)
  assert.deepEqual(await claimRole(db, 'nope', '123'), { ok: false, reason: 'bad code' })
  // code review 30 Dec: only once the workflow has posted it (it checks the league first)
  assert.equal((await claimRole(db, claim, '1234567890')).ok, false, 'not posted yet')
  await db.prepare('UPDATE milestones SET status = ?, msg_id = ?').bind('posted', '5').run()
  assert.deepEqual(await claimRole(db, claim.toLowerCase().replace('-', ' '), '1234567890'), { ok: true, role: MILESTONES['maps-1000'].role })
  assert.equal((await db.prepare('SELECT claim_user FROM milestones').first()).claim_user, '1234567890')
  assert.equal((await claimRole(db, claim, '1234567890')).ok, false, 'used up')
  assert.equal(normaliseClaim('bcdf2345'), 'BCDF-2345')
})

test('code review 30 Dec: one role code per account and milestone, whatever the league', async () => {
  const db = d1()
  assert.ok((await queueMilestone(db, A, { key: 'level-100', game: 'poe1', league: 'Covens', role: true }, NOW)).claim)
  const again = await queueMilestone(db, A, { key: 'level-100', game: 'poe1', league: 'Made Up', role: true }, NOW)
  assert.deepEqual(again, { queued: true }, 'posted, but no second code')
  assert.ok((await queueMilestone(db, 'b_BBBBBBBBBBBBBBBBBBBBBBBBBB', { key: 'level-100', game: 'poe1', league: 'Covens', role: true }, NOW)).claim, 'another account still gets one')
})

test('code review 30 Dec: names in public posts are plain letters, digits, spaces and -', () => {
  assert.equal(safeName('discord.gg/abc'), 'discordggabc')
  assert.equal(safeName('Bob\u200b\u202eevil'), 'Bobevil')
  assert.equal(safeName('Ｂｏｂ'), 'Bob', 'full-width letters fold to plain ones')
  assert.equal(safeName('Kai_the-Bold'), 'Kaithe-Bold')
  assert.equal(safeName('!!!'), null)
  assert.equal(safeName(''), null)
  assert.equal(milestoneLine({ mkey: 'level-90', game: 'poe1', league: 'Covens', name: 'x.y/z' }), '- **xyz** reached level 90 · PoE1, Covens')
})

test('remove: every row is marked for the workflow to take down, ids and names cleared', async () => {
  const db = d1()
  await queueMilestone(db, A, { key: 'level-50', game: 'poe1', league: 'Covens' }, NOW)
  await queueMilestone(db, A, { key: 'level-75', game: 'poe1', league: 'Covens', role: true }, NOW)
  await db.prepare('UPDATE milestones SET status = ?, msg_id = ?, claim_user = ? WHERE mkey = ?').bind('posted', '999', '42', 'level-75').run()
  await removeMilestones(db, A)
  const rows = (await db.prepare('SELECT mkey, status, claim_user, msg_id FROM milestones ORDER BY mkey').all()).results
  assert.deepEqual(rows, [{ mkey: 'level-50', status: 'remove', claim_user: null, msg_id: null }, { mkey: 'level-75', status: 'remove', claim_user: null, msg_id: '999' }])
})

test('the post line names nobody unless they chose a name', () => {
  assert.equal(milestoneLine({ mkey: 'level-100', game: 'poe1', league: 'Covens' }), '- A player reached level 100 · PoE1, Covens')
  assert.equal(milestoneLine({ mkey: 'battles-10', game: 'poe2', league: 'Conquerors', name: 'Zed', cls: 'Monk' }), '- **Zed** (Monk) fought 10 Conquerors battles · PoE2, Conquerors')
  assert.equal(milestoneLine({ mkey: 'nope' }), null)
})

test('the API routes: signed-in only, no sharing account needed', async () => {
  const { v2api } = await import('../worker/src/v2/api.js')
  const db = d1()
  const req = (m, p, b) => new Request('https://x.example/v2' + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })
  let r = await v2api(req('POST', '/milestone', { key: 'tester', game: 'poe2', league: 'Conquerors' }), { DB: db }, A, NOW)
  assert.deepEqual(await r.json(), { queued: true })
  r = await v2api(req('DELETE', '/milestones'), { DB: db }, A, NOW)
  assert.deepEqual(await r.json(), { removed: true })
  await assert.rejects(v2api(req('POST', '/milestone', { key: 'x', game: 'poe1', league: 'Covens' }), { DB: db }, A, NOW), e => e.status === 400)
})

test('drops (A4): plain item names and bands only, 3 a day, once per item a day, removed with milestones', async () => {
  assert.throws(() => cleanDrop({ item: 'see https://x.y', band: '1-5', game: 'poe1', league: 'Covens' }), /item/)
  assert.throws(() => cleanDrop({ item: '@everyone', band: '1-5', game: 'poe1', league: 'Covens' }), /item/)
  assert.throws(() => cleanDrop({ item: 'Mageblood', band: '1000', game: 'poe1', league: 'Covens' }), /value/)
  assert.deepEqual(cleanDrop({ item: " Hinekora's  Lock ", band: '100+', game: 'poe1', league: 'Covens', name: '@Gerry' }), { item: "Hinekora's Lock", band: '100+', game: 'poe1', league: 'Covens', name: 'Gerry' })
  const db = d1()
  assert.deepEqual(await queueDrop(db, A, { item: 'Mageblood', band: '100+', game: 'poe1', league: 'Covens' }, NOW), { queued: true })
  assert.deepEqual(await queueDrop(db, A, { item: 'Mageblood', band: '100+', game: 'poe1', league: 'Covens' }, NOW), { queued: false, reason: 'already shared today' })
  for (const item of ['Headhunter', 'Divine Orb']) await queueDrop(db, A, { item, band: '5-20', game: 'poe1', league: 'Covens' }, NOW)
  assert.equal(DROPS_PER_DAY, 3)
  await assert.rejects(queueDrop(db, A, { item: 'Mirror of Kalandra', band: '100+', game: 'poe1', league: 'Covens' }, NOW), /Enough/)
  await db.prepare('UPDATE drops SET status = ?, msg_id = ? WHERE item = ?').bind('posted', '777', 'Mageblood').run()
  await removeMilestones(db, A)
  assert.deepEqual((await db.prepare('SELECT item, status FROM drops ORDER BY item').all()).results.map(r => r.status), ['remove', 'remove', 'remove'])
  assert.equal(dropLine({ item: 'Mageblood', band: '100+', game: 'poe1', league: 'Covens', name: null }), '- A player found **Mageblood** (100+ divine) · PoE1, Covens')
  assert.equal(dropLine({ item: 'Divine Orb', band: '5-20', game: 'poe2', league: 'Dawn', name: 'Gerry' }), '- **Gerry** found **Divine Orb** (5 to 20 divine) · PoE2, Dawn')
})

test('30 Dec: a milestone can go out again after Remove my posts, once its old post is down', async () => {
  const db = d1()
  await queueMilestone(db, A, { key: 'battles-10', game: 'poe2', league: 'Conquerors', name: 'Old' }, NOW)
  await removeMilestones(db, A)
  // not posted yet: back in the queue, with the new name
  assert.deepEqual(await queueMilestone(db, A, { key: 'battles-10', game: 'poe2', league: 'Conquerors', name: 'Deathloom' }, NOW), { queued: true })
  let row = await db.prepare('SELECT status, name, msg_id FROM milestones').first()
  assert.deepEqual({ ...row }, { status: 'queued', name: 'Deathloom', msg_id: null })
  // posted, then removed: it comes down first
  await db.prepare('UPDATE milestones SET status = ?, msg_id = ?').bind('posted', '55').run()
  await removeMilestones(db, A)
  assert.deepEqual(await queueMilestone(db, A, { key: 'battles-10', game: 'poe2', league: 'Conquerors' }, NOW), { queued: false, reason: 'still being taken down, try again in an hour' })
  row = await db.prepare('SELECT status FROM milestones').first()
  assert.equal(row.status, 'remove')
})
