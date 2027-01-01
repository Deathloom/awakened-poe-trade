// Orbhoarder login service, private sharing (/v2): opaque accounts, encrypted files in D1,
// access requests and approvals, the board. Discord is faked; D1 is node:sqlite with D1's API.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { d1 } from './d1-shim.mjs'
import worker, { DeviceStore, discordPostName } from '../worker/src/index.js'
import { signToken, seal } from '../worker/src/lib.js'
import { accountId, oldEnough, normaliseShareCode, blockedSet } from '../worker/src/v2/ids.js'

const SECRET = 'x'.repeat(64)
const ACCT_SECRET = 'y'.repeat(64)
const BASE = 'https://orbhoarder-login.example.workers.dev'
const OLD_ID = '219820285749100554' // a 2021 Discord id

function memStorage () {
  const m = new Map()
  return {
    async get (k) { return m.get(k) },
    async put (k, v) { m.set(k, structuredClone(v)) },
    async delete (k) { m.delete(k) },
    async list ({ prefix }) { return new Map([...m].filter(([k]) => k.startsWith(prefix))) }
  }
}

function makeEnv (over = {}) {
  const obj = new DeviceStore({ storage: memStorage() })
  return {
    ORB_SESSION_SECRET: SECRET,
    ORB_ACCOUNT_SECRET: ACCT_SECRET,
    DISCORD_CLIENT_SECRET: 'dsecret',
    BUILDS_GITHUB_TOKEN: 'ghtoken',
    DISCORD_CLIENT_ID: '1581440712896028683',
    DISCORD_GUILD_ID: '111',
    DISCORD_ROLE_ID: '222',
    GITHUB_OWNER: 'POE-Builds',
    GITHUB_REPO: 'poe-builds',
    GITHUB_BRANCH: 'main',
    FOLDER_MAP: '{}',
    MIN_DISCORD_ACCOUNT_DAYS: '14',
    DEVICES: { idFromName: () => 'id', get: () => ({ fetch: (u, init) => obj.fetch(new Request(u, init)) }) },
    DB: d1(),
    ...over
  }
}

function fakeDiscord ({ roles = ['222'], id = OLD_ID, username = 'friendly', member = true } = {}) {
  const seen = []
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url)
    seen.push(u.pathname)
    if (u.host === 'discord.com' && u.pathname === '/api/v10/oauth2/token') {
      return Response.json({ access_token: 'dacc', refresh_token: 'dref-' + Math.random(), expires_in: 604800 })
    }
    if (u.host === 'discord.com' && u.pathname === '/api/v10/users/@me/guilds/111/member') return member ? Response.json({ roles, user: { id, username } }) : Response.json({ message: 'Unknown Guild' }, { status: 404 })
    if (u.host === 'discord.com' && u.pathname === '/api/v10/users/@me') return Response.json({ id, username })
    throw new Error('unexpected fetch ' + url)
  }
  return seen
}

const call = (env, path, init) => worker.fetch(new Request(BASE + path, init), env)
const form = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() })
const DEVICE = 'urn:ietf:params:oauth:grant-type:device_code'

async function signInV2 (env) {
  const start = await (await call(env, '/v2/login/device/code', form({ client_id: 'x' }))).json()
  const pageRes = await call(env, '/device?code=' + start.user_code)
  const html = await pageRes.text()
  const cookie = pageRes.headers.get('set-cookie').split(';')[0]
  const state = /state=([^&"]+)/.exec(html)[1]
  const cb = await call(env, `/callback?code=abc&state=${state}`, { headers: { Cookie: cookie } })
  const tok = await (await call(env, '/v2/login/oauth/access_token', form({ grant_type: DEVICE, device_code: start.device_code }))).json()
  return { html, cb, tok, start }
}

async function asAccount (discordId) {
  const acct = await accountId(ACCT_SECRET, discordId)
  const t = await signToken(SECRET, { t: 'a2', sub: acct, exp: 9e9 })
  return { acct, h: { Authorization: 'Bearer ' + t } }
}
const jsonReq = (method, h, body) => ({ method, headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const KEY_A = 'A'.repeat(1651)
const KEY_B = 'B'.repeat(1651)
const b64 = (s) => Buffer.from(s).toString('base64url')

test('ids: opaque, stable, not the Discord id; account age; share codes', async () => {
  const a = await accountId(ACCT_SECRET, OLD_ID)
  assert.match(a, /^a_[A-Za-z0-9_-]{20,30}$/)
  assert.equal(a, await accountId(ACCT_SECRET, OLD_ID))
  assert.notEqual(a, await accountId('z'.repeat(64), OLD_ID))
  assert.ok(!a.includes(OLD_ID))
  assert.ok(oldEnough(OLD_ID, '14', Date.now()))
  const brandNew = ((BigInt(Date.now() - 86400000 - 1420070400000)) << 22n).toString()
  assert.equal(oldEnough(brandNew, '14', Date.now()), false)
  assert.equal(oldEnough(brandNew, '0', Date.now()), true)
  assert.equal(normaliseShareCode('bcdf 2345-6789'), 'BCDF-2345-6789')
  assert.ok(blockedSet(' x , ' + a + ' ').has(a))
})

test('v2 sign-in (role gate): tokens carry only the opaque account, nothing of Discord is stored', async () => {
  fakeDiscord()
  const env = makeEnv()
  const { cb, tok, html } = await signInV2(env)
  assert.equal(cb.status, 200)
  assert.match(html, /scope=identify(\+|%20)guilds\.members\.read/)
  assert.ok(tok.access_token.startsWith('orb_'))
  const me = await (await call(env, '/v2/me', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json()
  assert.match(me.account, /^a_/)
  assert.match(me.shareCode, /^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/)
  // nothing in the database holds the Discord id or name
  const dump = JSON.stringify(env.DB.raw.prepare('SELECT * FROM accounts').all())
  assert.ok(!dump.includes(OLD_ID) && !dump.includes('friendly'))
  // a v2 token is no use on the old GitHub routes, and an old token is no use on /v2
  assert.equal((await call(env, '/user', { headers: { Authorization: 'Bearer ' + tok.access_token } })).status, 401)
  const old = await signToken(SECRET, { t: 'a', sub: OLD_ID, folder: 'friendly', exp: 9e9 })
  assert.equal((await call(env, '/v2/me', { headers: { Authorization: 'Bearer ' + old } })).status, 401)
  // renew
  const fresh = await (await call(env, '/v2/login/oauth/access_token', form({ grant_type: 'refresh_token', refresh_token: tok.refresh_token }))).json()
  assert.ok(fresh.access_token)
  // 30 Dec 2026: the app gets the Discord name for "Post as", in the answer only
  assert.equal(tok.discord_name, 'friendly')
  assert.equal(fresh.discord_name, 'friendly')
})

test('discordPostName: display name first, else the username, kept to what a post may show', () => {
  assert.equal(discordPostName({ global_name: 'Gerhard F', username: 'deathloom' }), 'Gerhard F')
  assert.equal(discordPostName({ global_name: '✨✨', username: 'death.loom_' }), 'deathloom')
  assert.equal(discordPostName({ global_name: null, username: '__' }), undefined)
  assert.equal(discordPostName(null), undefined)
})

test('v2 open gate: identify scope only, no server membership; too-new and blocked accounts refused', async () => {
  const seen = fakeDiscord({ roles: [] })
  const env = makeEnv({ ACCESS_GATE: 'open' })
  const { html, cb, tok } = await signInV2(env)
  assert.match(html, /scope=identify&/)
  assert.equal(cb.status, 200)
  assert.ok(tok.access_token)
  assert.ok(!seen.some(p => p.includes('/guilds/')))

  const brandNew = ((BigInt(Date.now() - 86400000 - 1420070400000)) << 22n).toString()
  fakeDiscord({ id: brandNew })
  const r = await signInV2(makeEnv({ ACCESS_GATE: 'open' }))
  assert.equal(r.cb.status, 403)
  assert.equal(r.tok.error, 'sign_in_failed')

  fakeDiscord()
  const blocked = await accountId(ACCT_SECRET, OLD_ID)
  const b = await signInV2(makeEnv({ ACCESS_GATE: 'open', BLOCKED_ACCOUNTS: blocked }))
  assert.equal(b.cb.status, 403)
  // and an existing token stops working once blocked
  const { h } = await asAccount(OLD_ID)
  assert.equal((await call(makeEnv({ BLOCKED_ACCOUNTS: blocked }), '/v2/me', { headers: h })).status, 403)
})

test('v2 role gate: no role, no access', async () => {
  fakeDiscord({ roles: [] })
  const { cb, tok } = await signInV2(makeEnv())
  assert.equal(cb.status, 403)
  assert.equal(tok.error, 'not_in_group')
})

test('v2 member gate: any member of the server, no role needed; not a member, no access', async () => {
  const seen = fakeDiscord({ roles: [] })
  const env = makeEnv({ ACCESS_GATE: 'member' })
  const { html, cb, tok } = await signInV2(env)
  assert.match(html, /scope=identify\+guilds\.members\.read&/)
  assert.equal(cb.status, 200)
  assert.ok(tok.access_token)
  assert.ok(seen.some(p => p.includes('/guilds/111/member')))
  assert.equal((await (await call(env, '/v2/info')).json()).gate, 'member')

  fakeDiscord({ member: false })
  const out = await signInV2(makeEnv({ ACCESS_GATE: 'member' }))
  assert.equal(out.cb.status, 403)
  assert.equal(out.tok.error, 'not_in_group')
  assert.match(out.tok.error_description, /members of the Orbhoarder Discord server/)

  // too-new accounts are still refused
  const brandNew = ((BigInt(Date.now() - 86400000 - 1420070400000)) << 22n).toString()
  fakeDiscord({ id: brandNew })
  assert.equal((await signInV2(makeEnv({ ACCESS_GATE: 'member' }))).cb.status, 403)
})

test('/v2 is off until set up; /v2/info says so', async () => {
  const env = makeEnv({ DB: undefined })
  const info = await (await call(env, '/v2/info')).json()
  assert.equal(info.ready, false)
  assert.equal((await call(env, '/v2/me')).status, 503)
  assert.equal((await call(makeEnv({ ORB_ACCOUNT_SECRET: '' }), '/v2/login/device/code', form({}))).status, 503)
})

test('vault: your own files only; others read only after you approve their request', async () => {
  const env = makeEnv()
  const A = await asAccount(OLD_ID)
  const B = await asAccount('319820285749100555')
  await call(env, '/v2/me/key', jsonReq('PUT', A.h, { publicKey: KEY_A }))
  await call(env, '/v2/me/key', jsonReq('PUT', B.h, { publicKey: KEY_B }))
  const put = (who, id, data, headers = {}) => call(env, '/v2/vault/me/' + id, {
    method: 'PUT', headers: { ...who.h, 'X-Orb-Meta': b64('meta'), 'X-Orb-Key-Version': '0', 'Content-Length': String(data.length), ...headers }, body: data
  })
  const id = 'o'.repeat(26)
  assert.equal((await put(A, id, new Uint8Array([1, 2, 3]))).status, 201)
  // a stale write loses
  assert.equal((await put(A, id, new Uint8Array([9]), { 'X-Orb-If-Rev': '0' })).status, 409)
  assert.equal((await put(A, id, new Uint8Array([4, 5]), { 'X-Orb-If-Rev': '1' })).status, 200)
  // nobody else can write into A's vault
  assert.equal((await call(env, `/v2/vault/${A.acct}/${id}`, { method: 'PUT', headers: B.h, body: 'x' })).status, 403)
  // B can't read A's vault, even its list
  assert.equal((await call(env, `/v2/vault/${A.acct}`, { headers: B.h })).status, 403)
  assert.equal((await call(env, `/v2/vault/${A.acct}/${id}`, { headers: B.h })).status, 403)
  // A can't approve someone who never asked
  assert.equal((await call(env, '/v2/grants/' + B.acct, jsonReq('PUT', A.h, { wrapped: b64('k'), keyVersion: 0 }))).status, 404)
  // B asks with A's share code
  const code = (await (await call(env, '/v2/me', { headers: A.h })).json()).shareCode
  const ask = await call(env, '/v2/requests', jsonReq('POST', B.h, { shareCode: code.toLowerCase(), publicKey: KEY_B, note: b64('sealed note') }))
  assert.equal(ask.status, 201)
  const inbox = await (await call(env, '/v2/requests', { headers: A.h })).json()
  assert.equal(inbox.incoming.length, 1)
  assert.equal(inbox.incoming[0].account, B.acct)
  // A approves
  assert.equal((await call(env, '/v2/grants/' + B.acct, jsonReq('PUT', A.h, { wrapped: b64('wrapped key'), keyVersion: 0 }))).status, 200)
  const listRes = await call(env, `/v2/vault/${A.acct}`, { headers: B.h })
  const list = await listRes.json()
  assert.equal(listRes.status, 200, JSON.stringify(list))
  assert.equal(list.files.length, 1)
  const file = await call(env, `/v2/vault/${A.acct}/${id}`, { headers: B.h })
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer())], [4, 5])
  const got = await (await call(env, '/v2/grants', { headers: B.h })).json()
  assert.equal(got.received[0].account, A.acct)
  // A takes it back
  assert.equal((await call(env, '/v2/grants/' + B.acct, { method: 'DELETE', headers: A.h })).status, 200)
  assert.equal((await call(env, `/v2/vault/${A.acct}/${id}`, { headers: B.h })).status, 403)
  // delete needs the current rev
  assert.equal((await call(env, `/v2/vault/me/${id}?rev=1`, { method: 'DELETE', headers: A.h })).status, 409)
  assert.equal((await call(env, `/v2/vault/me/${id}?rev=2`, { method: 'DELETE', headers: A.h })).status, 200)
  const me = await (await call(env, '/v2/me', { headers: A.h })).json()
  assert.equal(me.usage.files, 0)
  assert.equal(me.usage.bytes, 0)
})

test('vault: big files go in chunks and come back whole; quota holds', async () => {
  const env = makeEnv({ MAX_CHUNK_BYTES: '1000', MAX_ACCOUNT_BYTES: '5000' })
  const A = await asAccount(OLD_ID)
  const id = 'b'.repeat(26)
  const data = new Uint8Array(3500).map((_, i) => i % 251)
  const r = await call(env, '/v2/vault/me/' + id, { method: 'PUT', headers: { ...A.h, 'X-Orb-Meta': b64('m'), 'X-Orb-Key-Version': '0' }, body: data })
  assert.equal(r.status, 201)
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM chunks').get().n, 4)
  const back = new Uint8Array(await (await call(env, '/v2/vault/me/' + id, { headers: A.h })).arrayBuffer())
  assert.deepEqual(back, data)
  // overwriting replaces the chunks, it doesn't add to them
  await call(env, '/v2/vault/me/' + id, { method: 'PUT', headers: { ...A.h, 'X-Orb-Meta': b64('m'), 'X-Orb-Key-Version': '0' }, body: data.subarray(0, 1500) })
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM chunks').get().n, 2)
  const big = await call(env, '/v2/vault/me/' + 'c'.repeat(26), { method: 'PUT', headers: { ...A.h, 'X-Orb-Meta': b64('m'), 'X-Orb-Key-Version': '0' }, body: new Uint8Array(4000) })
  assert.equal(big.status, 413)
})

test('board: names are chosen per post; no account ids in the answer; only the poster closes', async () => {
  const env = makeEnv()
  const A = await asAccount(OLD_ID)
  const B = await asAccount('319820285749100555')
  const post = await call(env, '/v2/board', jsonReq('POST', A.h, { title: '[Give] Mageblood', body: 'free', name: 'Goblin' }))
  assert.equal(post.status, 201)
  const { id } = await post.json()
  assert.equal((await call(env, `/v2/board/${id}/comments`, jsonReq('POST', B.h, { body: 'me please', name: 'Bob' }))).status, 201)
  const text = await (await call(env, '/v2/board', { headers: B.h })).text()
  assert.ok(!text.includes(A.acct) && !text.includes(B.acct))
  const board = JSON.parse(text)
  assert.equal(board.listings[0].name, 'Goblin')
  assert.equal(board.listings[0].mine, false)
  assert.equal(board.listings[0].comments[0].mine, true)
  assert.equal((await call(env, `/v2/board/${id}/close`, jsonReq('POST', B.h, {}))).status, 403)
  assert.equal((await call(env, `/v2/board/${id}/close`, jsonReq('POST', A.h, {}))).status, 200)
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM board').get().n, 0)
  // a problem report from an older app is never stored as a listing
  const rep = await call(env, '/v2/board', jsonReq('POST', A.h, { title: '[bug] It broke', body: 'stack\n\n<!-- loot-goblin-report:abc -->\n\n<!-- loot-goblin-board:v1 -->', name: 'Goblin' }))
  assert.equal(rep.status, 422)
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM board').get().n, 0)
})

test('delete my account removes everything of mine', async () => {
  const env = makeEnv()
  const A = await asAccount(OLD_ID)
  await call(env, '/v2/me/key', jsonReq('PUT', A.h, { publicKey: KEY_A, backup: b64('enc backup') }))
  await call(env, '/v2/vault/me/' + 'd'.repeat(26), { method: 'PUT', headers: { ...A.h, 'X-Orb-Meta': b64('m'), 'X-Orb-Key-Version': '0' }, body: new Uint8Array([1]) })
  await call(env, '/v2/board', jsonReq('POST', A.h, { title: 't', body: 'b', name: 'n' }))
  assert.equal((await call(env, '/v2/me', { method: 'DELETE', headers: A.h })).status, 200)
  for (const t of ['objects', 'chunks', 'board']) assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n, 0, t)
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 0)
})

test('LEGACY_GITHUB=off closes the old GitHub routes but not v2', async () => {
  fakeDiscord()
  const env = makeEnv({ LEGACY_GITHUB: 'off' })
  assert.equal((await call(env, '/login/device/code', form({}))).status, 410)
  const old = await signToken(SECRET, { t: 'a', sub: '999', folder: 'f', exp: 9e9 })
  assert.equal((await call(env, '/user', { headers: { Authorization: 'Bearer ' + old } })).status, 410)
  const { tok } = await signInV2(env)
  assert.ok(tok.access_token)
  // an old refresh token can't be turned into a v2 one
  const rt = await signToken(SECRET, { t: 'r', sub: OLD_ID, exp: 9e9, d: await seal(SECRET, 'dref') })
  const r = await (await call(env, '/v2/login/oauth/access_token', form({ grant_type: 'refresh_token', refresh_token: rt }))).json()
  assert.equal(r.error, 'bad_refresh_token')
})

test('v2 caps on new accounts: daily and total, existing accounts unaffected', async () => {
  const env = makeEnv({ ACCESS_GATE: 'open', MAX_NEW_ACCOUNTS_PER_DAY: '2', MAX_ACCOUNTS: '3' })
  const ids = ['219820285749100554', '219820285749100555', '219820285749100556', '219820285749100557']
  const status = async (id) => (await call(env, '/v2/me', { headers: (await asAccount(id)).h })).status
  assert.equal(await status(ids[0]), 200)
  assert.equal(await status(ids[1]), 200)
  // a third new account today is refused, the first two still work
  assert.equal(await status(ids[2]), 503)
  assert.equal(await status(ids[0]), 200)
  // next day: daily cap resets, total cap (3) still holds
  await env.DB.prepare('UPDATE accounts SET created = created - 2 * 86400').run()
  assert.equal(await status(ids[2]), 200)
  assert.equal(await status(ids[3]), 503)
})

// 22 Dec 2026: problem reports (worker/src/v2/reports.js)
test('v2 problem reports: signed in only, scrubbed, one row per problem, capped per day', async () => {
  const env = makeEnv()
  const { acct, h } = await asAccount(OLD_ID)
  const send = (body, hh = h) => call(env, '/v2/report', jsonReq('POST', hh, body))
  const r = { key: 'a1b2c3d4e5f6', title: '[auto] overlay: TypeError: x is undefined', body: 'TypeError at C:\\Users\\Gerhard\\AppData\\x.js\nAuthorization: Bearer ghp_' + 'z'.repeat(30), version: '1.0.113-beta.6' }
  assert.equal((await send(r, {})).status, 401)
  const first = await send(r)
  assert.equal(first.status, 200)
  assert.deepEqual(await first.json(), { stored: true, count: 1 })
  const row = env.DB.raw.prepare('SELECT * FROM reports').get()
  assert.equal(row.count, 1)
  assert.ok(!row.body.includes('Gerhard'), 'home folder scrubbed again on the server')
  assert.ok(!row.body.includes('ghp_'), 'token scrubbed again on the server')
  // no sharing account is made for a report, and no Discord id is stored anywhere
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 0)
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM report_seen').all()).includes(OLD_ID))
  // a repeat bumps the count, not the players
  await send({ ...r, version: '1.0.113-beta.7' })
  let again = env.DB.raw.prepare('SELECT count, players, version FROM reports').get()
  assert.deepEqual({ ...again }, { count: 2, players: 1, version: '1.0.113-beta.7' })
  // another player with the same problem
  const other = await asAccount('319820285749100554')
  await send(r, other.h)
  again = env.DB.raw.prepare('SELECT count, players FROM reports').get()
  assert.deepEqual({ ...again }, { count: 3, players: 2 })
  // bad input
  assert.equal((await send({ ...r, key: 'nope' })).status, 400)
  assert.equal((await send({ ...r, version: 'v 1; drop' })).status, 400)
  assert.equal((await send({ ...r, title: '' })).status, 400)
  // daily cap per account
  for (let i = 0; i < 20; i++) await send({ ...r, key: i.toString(16).padStart(12, '0') })
  assert.equal((await send({ ...r, key: 'ffffffffffff' })).status, 429)
  assert.ok(acct)
})

test('v2 problem reports: old problems are cleared after 30 days', async () => {
  const { storeReport } = await import('../worker/src/v2/reports.js')
  const db = d1()
  const day = 86400_000
  const base = Date.UTC(2026, 11, 1)
  await storeReport(db, 'a_one', { key: '000000000001', title: 't', body: 'b', version: '1.0.0' }, base)
  await storeReport(db, 'a_one', { key: '000000000002', title: 't', body: 'b', version: '1.0.0' }, base + 31 * day)
  const keys = db.raw.prepare('SELECT key FROM reports').all().map(x => x.key)
  assert.deepEqual(keys, ['000000000002'])
  assert.deepEqual(db.raw.prepare('SELECT key FROM report_seen').all().map(x => x.key), ['000000000002'])
})
