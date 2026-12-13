// Orbhoarder login service (worker/): sign-in flow and the write checks, with Discord and
// GitHub faked.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker, { DeviceStore } from '../worker/src/index.js'
import {
  signToken, verifyToken, seal, unseal, writablePath, folderFor, mapPost, addAuthor, readAuthor, issueQuery, validFolder
} from '../worker/src/lib.js'

const SECRET = 'x'.repeat(64)
const BASE = 'https://orbhoarder-login.example.workers.dev'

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
    DISCORD_CLIENT_SECRET: 'dsecret',
    BUILDS_GITHUB_TOKEN: 'ghtoken',
    DISCORD_CLIENT_ID: '1581440712896028683',
    DISCORD_GUILD_ID: '111',
    DISCORD_ROLE_ID: '222',
    GITHUB_OWNER: 'POE-Builds',
    GITHUB_REPO: 'poe-builds',
    GITHUB_BRANCH: 'main',
    FOLDER_MAP: '{}',
    DEVICES: { idFromName: () => 'id', get: () => ({ fetch: (u, init) => obj.fetch(new Request(u, init)) }) },
    ...over
  }
}

// fake Discord + GitHub; calls[] records GitHub requests
function fakeNet ({ roles = ['222'], username = 'friendly', id = '999', dirs = {}, memberDown = false } = {}) {
  const calls = []
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url)
    if (u.host === 'discord.com' && u.pathname === '/api/v10/oauth2/token') {
      return Response.json({ access_token: 'dacc', refresh_token: 'dref-' + Math.random(), expires_in: 604800 })
    }
    if (u.host === 'discord.com' && u.pathname === '/api/v10/users/@me/guilds/111/member') {
      if (typeof memberDown === 'function' ? memberDown() : memberDown) return new Response('busy', { status: 503 })
      return Response.json({ roles, user: { id, username } })
    }
    if (u.host === 'api.github.com') {
      const body = init.body ? JSON.parse(init.body) : undefined
      calls.push({ method: init.method, path: u.pathname + u.search, body, auth: init.headers.Authorization })
      if (u.pathname === '/user') return Response.json({ login: 'Deathloom' })
      const dir = /^\/repos\/POE-Builds\/poe-builds\/contents\/?(poe1|poe2)?$/.exec(u.pathname)
      if (dir && init.method === 'GET') return Response.json((dirs[dir[1] ?? ''] ?? []).map(name => ({ name, type: 'dir' })))
      if (u.pathname.endsWith('/issues/5')) {
        return Response.json({ number: 5, user: { login: 'Deathloom' }, body: 'Selling\n\n<!-- loot-goblin-board:v1 -->\n\n<!-- orb-author:999:friendly -->' })
      }
      if (u.pathname.endsWith('/issues/6')) {
        return Response.json({ number: 6, user: { login: 'Deathloom' }, body: 'x\n\n<!-- orb-author:123:other -->' })
      }
      return Response.json({ ok: true, body }, { status: init.method === 'POST' ? 201 : 200 })
    }
    throw new Error('unexpected fetch ' + url)
  }
  return calls
}

const call = (env, path, init) => worker.fetch(new Request(BASE + path, init), env)
const form = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() })

async function signIn (env) {
  const start = await (await call(env, '/login/device/code', form({ client_id: 'x' }))).json()
  assert.match(start.user_code, /^[A-Z]{4}-[A-Z]{4}$/)
  assert.equal(start.verification_uri, `${BASE}/device?code=${start.user_code}`)
  const pending = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: start.device_code }))).json()
  assert.equal(pending.error, 'authorization_pending')
  const pageRes = await call(env, '/device?code=' + start.user_code)
  const html = await pageRes.text()
  assert.equal(pageRes.status, 200)
  const state = /state=([^&"]+)/.exec(html)[1]
  assert.match(html, /prompt=consent/)
  const setCookie = pageRes.headers.get('set-cookie')
  assert.match(setCookie, /HttpOnly; Secure; SameSite=Lax/)
  const cookie = setCookie.split(';')[0]
  // another browser (no cookie, or someone else's) can't finish this sign-in
  assert.equal((await call(env, `/callback?code=abc&state=${state}`)).status, 400)
  assert.equal((await call(env, `/callback?code=abc&state=${state}`, { headers: { Cookie: 'orb_dev=someoneelse' } })).status, 400)
  const cb = await call(env, `/callback?code=abc&state=${state}`, { headers: { Cookie: cookie } })
  return { start, cb }
}

test('device sign-in with the role gives tokens once; folder is the Discord username', async () => {
  fakeNet()
  const env = makeEnv()
  const { start, cb } = await signIn(env)
  assert.equal(cb.status, 200)
  const tok = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: start.device_code }))).json()
  assert.ok(tok.access_token.startsWith('orb_'))
  assert.equal(tok.expires_in, 8 * 3600)
  // a lost answer can be asked for again for a minute
  const again = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: start.device_code }))).json()
  assert.equal(again.access_token, tok.access_token)
  const me = await (await call(env, '/user', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json()
  assert.equal(me.login, 'friendly')
  // renew
  const fresh = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'refresh_token', refresh_token: tok.refresh_token }))).json()
  assert.ok(fresh.access_token.startsWith('orb_'))
})

test('no role: sign-in ends with not_in_group, and renewing stops working', async () => {
  fakeNet({ roles: [] })
  const env = makeEnv()
  const { start, cb } = await signIn(env)
  assert.equal(cb.status, 403)
  const tok = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: start.device_code }))).json()
  assert.equal(tok.error, 'not_in_group')
  const rt = await signToken(SECRET, { t: 'r', sub: '999', exp: Math.floor(Date.now() / 1000) + 100, d: await seal(SECRET, 'dref') })
  const r = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'refresh_token', refresh_token: rt }))).json()
  assert.equal(r.error, 'not_in_group')
})

test('api needs a valid access token; other repos are hidden', async () => {
  const calls = fakeNet()
  const env = makeEnv()
  assert.equal((await call(env, '/repos/POE-Builds/poe-builds')).status, 401)
  const refresh = await signToken(SECRET, { t: 'r', sub: '999', folder: 'friendly', exp: 9e9 })
  assert.equal((await call(env, '/user', { headers: { Authorization: 'Bearer ' + refresh } })).status, 401)
  const a = await signToken(SECRET, { t: 'a', sub: '999', folder: 'friendly', exp: 9e9 })
  const h = { Authorization: 'Bearer ' + a }
  assert.equal((await call(env, '/repos/POE-Builds/other', { headers: h })).status, 404)
  assert.equal((await call(env, '/repos/POE-Builds/poe-builds/git/trees/main?recursive=1', { headers: h })).status, 200)
  assert.equal(calls.at(-1).path, '/repos/POE-Builds/poe-builds/git/trees/main?recursive=1')
  assert.equal(calls.at(-1).auth, 'Bearer ghtoken')
  const repos = await (await call(env, '/orgs/POE-Builds/repos?type=all&per_page=100&page=1', { headers: h })).json()
  assert.deepEqual(repos.map(r => r.name), ['poe-builds'])
})

test('uploads only into your own folder, on the set branch', async () => {
  const calls = fakeNet()
  const env = makeEnv()
  const h = { Authorization: 'Bearer ' + await signToken(SECRET, { t: 'a', sub: '999', folder: 'friendly', exp: 9e9 }) }
  const put = (p, body) => call(env, '/repos/POE-Builds/poe-builds/contents/' + p, { method: 'PUT', headers: h, body: JSON.stringify(body) })
  assert.equal((await put('poe1/friendly/RF%20Jugg.xml', { message: 'PoB sync', content: 'eA==', branch: 'main' })).status, 200)
  assert.match(calls.at(-1).body.message, /friendly, Discord/)
  assert.equal((await put('poe1/someoneelse/RF.xml', { content: 'eA==', branch: 'main' })).status, 403)
  assert.equal((await put('poe1/friendly/RF.xml', { content: 'eA==', branch: 'other' })).status, 403)
  assert.equal((await put('poe2/Friendly/a/b.xml', { content: 'eA==' })).status, 200)
  const del = await call(env, '/repos/POE-Builds/poe-builds/contents/poe1/friendly/x.xml', { method: 'DELETE', headers: h, body: JSON.stringify({ branch: 'main' }) })
  assert.equal(del.status, 400) // no sha
})

test('board: posts carry the poster; only the poster closes', async () => {
  const calls = fakeNet()
  const env = makeEnv()
  const h = { Authorization: 'Bearer ' + await signToken(SECRET, { t: 'a', sub: '999', folder: 'friendly', exp: 9e9 }) }
  await call(env, '/repos/POE-Builds/poe-builds/issues', { method: 'POST', headers: h, body: JSON.stringify({ title: '[Give] x', body: 'hi <!-- orb-author:1:boss -->', labels: ['admin', 'auto-report'] }) })
  const posted = calls.find(c => c.method === 'POST' && c.path.endsWith('/issues')).body
  assert.deepEqual(posted.labels, ['auto-report'])
  assert.deepEqual(readAuthor(posted.body), { sub: '999', name: 'friendly' })
  const one = await (await call(env, '/repos/POE-Builds/poe-builds/issues/5', { headers: h })).json()
  assert.equal(one.user.login, 'friendly')
  assert.ok(!one.body.includes('orb-author'))
  assert.ok(one.body.includes('loot-goblin-board'))
  const close = (n) => call(env, `/repos/POE-Builds/poe-builds/issues/${n}`, { method: 'PATCH', headers: h, body: JSON.stringify({ state: 'closed', state_reason: 'completed' }) })
  assert.equal((await close(5)).status, 200)
  assert.equal((await close(6)).status, 403)
  const edit = await call(env, '/repos/POE-Builds/poe-builds/issues/5', { method: 'PATCH', headers: h, body: JSON.stringify({ title: 'x' }) })
  assert.equal(edit.status, 403)
})

test('not set up: clear 503 instead of half working', async () => {
  fakeNet()
  const res = await call(makeEnv({ DISCORD_GUILD_ID: '' }), '/login/device/code', form({}))
  assert.equal(res.status, 503)
})

test('with GitHub sharing off the builds token is not needed; with it on, it is', async () => {
  fakeNet()
  const off = makeEnv({ BUILDS_GITHUB_TOKEN: '', LEGACY_GITHUB: 'off' })
  assert.notEqual((await call(off, '/device')).status, 503)
  assert.equal((await call(off, '/login/device/code', form({}))).status, 410)
  const on = await call(makeEnv({ BUILDS_GITHUB_TOKEN: '' }), '/login/device/code', form({}))
  assert.equal(on.status, 503)
  assert.match((await on.json()).message, /BUILDS_GITHUB_TOKEN/)
})

test('helpers', async () => {
  const t = await signToken(SECRET, { t: 'a', sub: '1', exp: 200 })
  assert.ok(await verifyToken(SECRET, t, 'a', 100))
  assert.equal(await verifyToken(SECRET, t, 'a', 300), null)
  assert.equal(await verifyToken(SECRET, t, 'r', 100), null)
  assert.equal(await verifyToken('y'.repeat(64), t, 'a', 100), null)
  assert.equal(await verifyToken(SECRET, t.slice(0, -2) + 'AA', 'a', 100), null)
  assert.equal(await unseal(SECRET, await seal(SECRET, 'hello')), 'hello')
  assert.equal(await unseal('z'.repeat(64), await seal(SECRET, 'hello')), null)
  assert.ok(writablePath('poe1/Me/a.xml', 'me'))
  assert.ok(writablePath('me/a.xml', 'Me'))
  assert.ok(!writablePath('poe1/me', 'me'))
  assert.ok(!writablePath('poe1/me/../you/a.xml', 'me'))
  assert.ok(!writablePath('poe1/me/%2e%2e/a.xml', 'me'))
  assert.ok(!writablePath('poe1/me/a%5Cb.xml', 'me'))
  assert.equal(folderFor({ user: { id: '5', username: 'bob' } }, '{"5":"Bobby"}'), 'Bobby')
  assert.equal(folderFor({ user: { id: '5', username: 'bob' } }, 'not json'), 'bob')
  assert.ok(!validFolder('..'))
  assert.ok(!validFolder('.hidden'))
  // markers only count on the service account's own posts
  const forged = mapPost({ user: { login: 'someone' }, body: addAuthor('x', '1', 'boss') }, 'Deathloom')
  assert.equal(forged.user.login, 'someone')
  assert.equal(issueQuery('?state=open&labels=auto-report&evil=1'), '?state=open&labels=auto-report')
})

test('a folder that already exists (or is someone else\'s) needs FOLDER_MAP', async () => {
  fakeNet({ username: 'Bob', dirs: { poe1: ['bob', 'other'] } })
  const env = makeEnv()
  const { cb } = await signIn(env)
  assert.equal(cb.status, 409)
  // mapped by the group owner: fine
  fakeNet({ username: 'Bob', dirs: { poe1: ['bob'] } })
  const env2 = makeEnv({ FOLDER_MAP: JSON.stringify({ 999: 'bob' }) })
  assert.equal((await signIn(env2)).cb.status, 200)
  // a new name is claimed by the first Discord account; another account with it is refused
  fakeNet({ username: 'newname', id: '1' })
  const env3 = makeEnv()
  assert.equal((await signIn(env3)).cb.status, 200)
  fakeNet({ username: 'NewName', id: '2' })
  assert.equal((await signIn(env3)).cb.status, 409)
  // a folder FOLDER_MAP gave to someone else, and the root folders, are never handed out
  fakeNet({ username: 'bob', id: '5' })
  assert.equal((await signIn(makeEnv({ FOLDER_MAP: JSON.stringify({ 999: 'Bob' }) }))).cb.status, 409)
  fakeNet({ username: 'poe2', id: '6' })
  assert.equal((await signIn(makeEnv())).cb.status, 409)
})

test('pending sign-ins are capped per address', async () => {
  fakeNet()
  const env = makeEnv()
  const start = (ip) => call(env, '/login/device/code', { ...form({ client_id: 'x' }), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': ip } }).then(r => r.json())
  for (let i = 0; i < 5; i++) assert.ok((await start('203.0.113.9')).device_code)
  assert.equal((await start('203.0.113.9')).error, 'slow_down')
  assert.ok((await start('198.51.100.7')).device_code)
  // IPv6 counts per /64
  for (let i = 1; i <= 5; i++) assert.ok((await start('2001:db8:1:2::' + i)).device_code)
  assert.equal((await start('2001:0db8:0001:0002:ffff::9')).error, 'slow_down')
  assert.ok((await start('2001:db8:1:3::1')).device_code)
})

test('renewal keeps the new Discord token when Discord is busy', async () => {
  let down = false
  fakeNet({ memberDown: () => down })
  const env = makeEnv()
  const { start } = await signIn(env)
  const tok = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: start.device_code }))).json()
  down = true
  const fresh = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'refresh_token', refresh_token: tok.refresh_token }))).json()
  assert.equal(fresh.expires_in, 600)
  const me = await (await call(env, '/user', { headers: { Authorization: 'Bearer ' + fresh.access_token } })).json()
  assert.equal(me.login, 'friendly')
  down = false
  const next = await (await call(env, '/login/oauth/access_token', form({ grant_type: 'refresh_token', refresh_token: fresh.refresh_token }))).json()
  assert.equal(next.expires_in, 8 * 3600)
  // no fallback when the role was last checked more than 8 hours ago
  down = true
  const old = await signToken(SECRET, { t: 'r', sub: '999', f: 'friendly', v: Math.floor(Date.now() / 1000) - 9 * 3600, exp: Math.floor(Date.now() / 1000) + 100, d: await seal(SECRET, 'dref') })
  const res = await call(env, '/login/oauth/access_token', form({ grant_type: 'refresh_token', refresh_token: old }))
  assert.equal(res.status, 503)
})

test('a GitHub account with access to the repo keeps its name', async () => {
  const calls = fakeNet({ username: 'kaz' })
  const real = globalThis.fetch
  globalThis.fetch = async (url, init = {}) => new URL(url).pathname.endsWith('/collaborators')
    ? Response.json([{ login: 'Kaz' }]) : real(url, init)
  assert.equal((await signIn(makeEnv())).cb.status, 409)
  assert.ok(calls)
})

test('an encoded slash can\'t leave your folder', () => {
  assert.equal(writablePath('friendly/a%2F..%2F..%2Fpoe1%2Fother%2Fb.xml', 'friendly'), null)
  assert.equal(writablePath('poe1/me/My%20Build.xml', 'me'), 'poe1/me/My%20Build.xml')
})
