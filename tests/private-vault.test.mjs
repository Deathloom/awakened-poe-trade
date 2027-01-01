// Private build sharing end to end: Path of Building's GitHub-style calls -> the local gateway
// -> the real login service code (worker/, with D1 on node:sqlite). Discord is faked.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { d1 } from './d1-shim.mjs'
import worker, { DeviceStore } from '../worker/src/index.js'
import { signToken } from '../worker/src/lib.js'
import { accountId } from '../worker/src/v2/ids.js'
import { PrivateVault, PrivateGateway, ownPath, folderNames, joinPath } from './.build/private-gateway.mjs'
import { keyCheck } from './.build/vault-crypto.mjs'

const SECRET = 'x'.repeat(64)
const ACCT = 'y'.repeat(64)
const BASE = 'https://orbhoarder-login.example.workers.dev'
const IDS = { alice: '219820285749100554', bob: '319820285749100555', carol: '419820285749100556', dave: '519820285749100557', eve: '619820285749100558', frank: '719820285749100559', grace: '819820285749100560' }

function makeEnv () {
  const m = new Map()
  const storage = { get: async k => m.get(k), put: async (k, v) => { m.set(k, structuredClone(v)) }, delete: async k => { m.delete(k) }, list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }
  const obj = new DeviceStore({ storage })
  return {
    ORB_SESSION_SECRET: SECRET,
    ORB_ACCOUNT_SECRET: ACCT,
    DISCORD_CLIENT_SECRET: 'd',
    DISCORD_CLIENT_ID: '1',
    DISCORD_GUILD_ID: '111',
    DISCORD_ROLE_ID: '222',
    GITHUB_OWNER: 'POE-Builds',
    GITHUB_REPO: 'poe-builds',
    GITHUB_BRANCH: 'main',
    FOLDER_MAP: '{}',
    DEVICES: { idFromName: () => 'id', get: () => ({ fetch: (u, init) => obj.fetch(new Request(u, init)) }) },
    DB: d1()
  }
}

const env = makeEnv()
const toWorker = (url, init) => worker.fetch(new Request(url, init), env)
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith(BASE)) return toWorker(url, init)
  throw new Error('unexpected fetch ' + url)
}

function memStore () {
  let v = null
  return { load: () => v && structuredClone(v), save: (x) => { v = x && structuredClone(x) }, peek: () => v }
}

async function player (who, folder) {
  const token = await signToken(SECRET, { t: 'a2', sub: await accountId(ACCT, IDS[who]), exp: 9e9 })
  const store = memStore()
  const vault = new PrivateVault(BASE, store, toWorker)
  vault.setToken(token)
  const gw = new PrivateGateway(vault, { player: () => folder, root: () => 'poe1', loginBase: BASE })
  const auth = 'Bearer ' + token
  const call = async (method, p, body) => {
    try {
      return await gw.route(method, p.split('?')[0], new URLSearchParams(p.split('?')[1] ?? ''), auth, Buffer.from(body ? JSON.stringify(body) : ''))
    } catch (e) {
      if (typeof e?.status === 'number') return { status: e.status, body: { message: e.message } }
      throw e
    }
  }
  return { vault, gw, store, call, token }
}

const REPO = '/repos/POE-Builds/poe-builds'
const put = (pl, path, text, sha) => pl.call('PUT', REPO + '/contents/' + encodeURIComponent(path).replace(/%2F/g, '/'), { content: Buffer.from(text).toString('base64'), sha, branch: 'main' })
const tree = async (pl) => (await pl.call('GET', REPO + '/git/trees/main?recursive=1')).body.tree

test('paths: own folder only; friends get safe, unique folder names', () => {
  assert.deepEqual(ownPath('poe1/Me/RF/a.xml', 'me', 'poe1'), { root: 'poe1', path: 'RF/a.xml' })
  assert.equal(ownPath('poe1/Other/a.xml', 'Me', 'poe1'), null)
  assert.equal(ownPath('poe2/Me/a.xml', 'Me', 'poe1'), null)
  assert.equal(ownPath('poe1/Me', 'Me', 'poe1'), null)
  assert.deepEqual(ownPath('Me/a.xml', 'Me', ''), { root: '', path: 'a.xml' })
  const n = folderNames('Goblin', [{ account: 'a_1', name: 'goblin' }, { account: 'a_2', name: 'Zoë Smith' }, { account: 'a_3', name: '..' }, { account: 'a_4', name: 'Zoe Smith' }])
  assert.equal(n.get('a_1'), 'goblin-2')
  assert.equal(n.get('a_2'), 'Zoe_Smith')
  assert.equal(n.get('a_3'), 'Friend')
  assert.equal(n.get('a_4'), 'Zoe_Smith-2')
  assert.equal(joinPath('', 'a', 'b/c'), 'a/b/c')
})

test('first use: keys and a recovery code; nothing syncs before that', async () => {
  const alice = await player('alice', 'Alice')
  const who = await alice.call('GET', '/user')
  assert.equal(who.status, 409)
  assert.match(who.body.message, /not set up/)
  const code = await alice.vault.setUp()
  assert.equal(alice.vault.recoveryCodeToShow(), code)
  alice.vault.recoveryCodeSaved()
  assert.equal(alice.vault.recoveryCodeToShow(), null)
  assert.equal((await alice.call('GET', '/user')).body.login, 'Alice')
})

test('push and pull through the gateway; the server only holds ciphertext', async () => {
  const alice = await player('alice', 'Alice')
  await alice.vault.startOver()
  assert.deepEqual(await tree(alice), [])
  const xml = '<PathOfBuilding><Build className="Marauder" /></PathOfBuilding>'
  const up = await put(alice, 'poe1/Alice/RF Jugg.xml', xml)
  assert.equal(up.status, 201)
  // someone else's folder: refused
  assert.equal((await put(alice, 'poe1/Bob/x.xml', 'x')).status, 403)
  const t = await tree(alice)
  assert.deepEqual(t.map(e => e.path), ['poe1/Alice/RF Jugg.xml'])
  const blob = await alice.call('GET', REPO + '/git/blobs/' + t[0].sha)
  assert.equal(blob.body.toString(), xml)
  // update needs the current sha
  assert.equal((await put(alice, 'poe1/Alice/RF Jugg.xml', xml + ' ')).status, 409)
  assert.equal((await put(alice, 'poe1/Alice/RF Jugg.xml', xml + ' ', t[0].sha)).status, 200)
  // the database holds no file name, no build text
  const dump = JSON.stringify(env.DB.raw.prepare('SELECT * FROM objects').all()) + Buffer.concat(env.DB.raw.prepare('SELECT data FROM chunks').all().map(r => Buffer.from(r.data))).toString('latin1')
  assert.ok(!dump.includes('RF Jugg') && !dump.includes('Marauder'))
  const t2 = await tree(alice)
  assert.equal((await alice.call('DELETE', REPO + '/contents/poe1/Alice/RF%20Jugg.xml', { sha: t2[0].sha })).status, 200)
  assert.deepEqual(await tree(alice), [])
})

test('a friend sees nothing until you approve, then sees your folder; take it back and they stop', async () => {
  const alice = await player('alice', 'Alice')
  await alice.vault.startOver()
  const bob = await player('bob', 'Bob')
  await bob.vault.setUp()
  await put(alice, 'poe1/Alice/Boneshatter.xml', '<b/>')
  await put(bob, 'poe1/Bob/Mine.xml', '<m/>')
  // Bob sees only his own
  assert.deepEqual((await tree(bob)).map(e => e.path), ['poe1/Bob/Mine.xml'])
  // Bob asks with Alice's share code
  const code = (await alice.vault.me(true)).shareCode
  await bob.vault.requestAccess(code, 'Bobby', 'hi from the guild')
  const inbox = await alice.vault.requests()
  assert.equal(inbox.incoming.length, 1)
  assert.equal(inbox.incoming[0].name, 'Bobby')
  assert.equal(inbox.incoming[0].message, 'hi from the guild')
  // still nothing for Bob
  assert.equal((await tree(bob)).length, 1)
  await alice.vault.approve(inbox.incoming[0], 'Goblin Queen')
  assert.deepEqual((await alice.vault.approved()).map(a => a.name), ['Bobby'])
  bob.vault.forget()
  bob.vault.setToken(bob.token)
  const t = await tree(bob)
  assert.deepEqual(t.map(e => e.path).sort(), ['poe1/Bob/Mine.xml', 'poe1/Goblin_Queen/Boneshatter.xml'])
  const shared = t.find(e => e.path.includes('Goblin'))
  assert.equal((await bob.call('GET', REPO + '/git/blobs/' + shared.sha)).body.toString(), '<b/>')
  // Bob can't write into Alice's folder
  assert.equal((await put(bob, 'poe1/Goblin_Queen/x.xml', 'x')).status, 403)
  // Alice takes it back: new key, files re-encrypted, Bob sees nothing of hers
  await alice.vault.revoke(inbox.incoming[0].account)
  assert.equal(alice.store.peek().keys.keyVersion, 1)
  bob.vault.forget()
  bob.vault.setToken(bob.token)
  assert.deepEqual((await tree(bob)).map(e => e.path), ['poe1/Bob/Mine.xml'])
  // Alice still reads her own after the key change
  const at = await tree(alice)
  assert.equal((await alice.call('GET', REPO + '/git/blobs/' + at[0].sha)).body.toString(), '<b/>')
})

test('a key the service swaps in is caught: no approval, no new key for it', async () => {
  const alice = await player('alice', 'Alice')
  await alice.vault.startOver()
  const bob = await player('bob', 'Bob')
  await bob.vault.startOver()
  const eve = await player('eve', 'Eve')
  await eve.vault.startOver()
  const dave = await player('dave', 'Dave')
  await dave.vault.startOver()
  const code = (await alice.vault.me(true)).shareCode
  const eveKey = (await eve.vault.me(true)).publicKey
  const bobAcct = (await bob.vault.me(true)).account
  const daveAcct = (await dave.vault.me(true)).account
  // the service puts Eve's key on Bob's real request
  await bob.vault.requestAccess(code, 'Bobby')
  await env.DB.prepare('UPDATE requests SET requester_key = ? WHERE requester = ?').bind(eveKey, bobAcct).run()
  let q = (await alice.vault.requests()).incoming[0]
  assert.equal(q.verified, false)
  assert.equal(q.name, 'Unchecked request')
  await assert.rejects(alice.vault.approve(q, 'Goblin Queen'), /can't be checked/)
  // sent again untouched: checked, and its key check matches the one Bob sees
  await bob.vault.requestAccess(code, 'Bobby')
  q = (await alice.vault.requests()).incoming[0]
  assert.equal(q.verified, true)
  assert.equal(q.check, keyCheck((await bob.vault.me(true)).publicKey))
  assert.match(q.check, /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/)
  await alice.vault.approve(q, 'Goblin Queen')
  await dave.vault.requestAccess(code, 'Dave')
  await alice.vault.approve((await alice.vault.requests()).incoming[0], 'Goblin Queen')
  // later the service swaps Bob's key; a key change after removing Dave leaves Bob out
  await env.DB.prepare('UPDATE accounts SET public_key = ? WHERE id = ?').bind(eveKey, bobAcct).run()
  await alice.vault.revoke(daveAcct)
  const g = await env.DB.prepare('SELECT key_version FROM grants WHERE grantee = ?').bind(bobAcct).first()
  assert.equal(g.key_version, 0)
})

test('a friend\'s files stay in their own folder, whatever root they wrote', async () => {
  const alice = await player('alice', 'Alice')
  await alice.vault.startOver()
  const bob = await player('bob', 'Bob')
  await bob.vault.startOver()
  // Alice writes a file whose root is Bob's own folder
  const bobGw = new PrivateGateway(alice.vault, { player: () => 'Alice', root: () => 'poe1/Bob', loginBase: BASE })
  const r = await bobGw.route('PUT', REPO + '/contents/poe1/Bob/Alice/x.xml', new URLSearchParams(), 'Bearer ' + alice.token, Buffer.from(JSON.stringify({ content: Buffer.from('<x/>').toString('base64'), branch: 'main' })))
  assert.ok(r.status < 300, String(r.status))
  await bob.vault.requestAccess((await alice.vault.me(true)).shareCode, 'Bob')
  await alice.vault.approve((await alice.vault.requests()).incoming[0], 'Ally')
  bob.vault.forget()
  bob.vault.setToken(bob.token)
  assert.deepEqual((await tree(bob)).map(e => e.path), ['poe1/Ally/x.xml'])
})

test('a new PC: the recovery code brings the keys back; a wrong one does not', async () => {
  const carol = await player('carol', 'Carol')
  const code = await carol.vault.setUp()
  await put(carol, 'poe1/Carol/a.xml', '<a/>')
  const pc2 = await player('carol', 'Carol')
  assert.equal(await pc2.vault.keyState(), 'restore')
  assert.equal((await pc2.call('GET', '/user')).status, 409)
  await assert.rejects(pc2.vault.restore('0000-0000-0000-0000-0000-0000-0000-0000'), /does not match/)
  await pc2.vault.restore(code.toLowerCase())
  const t = await tree(pc2)
  assert.equal((await pc2.call('GET', REPO + '/git/blobs/' + t[0].sha)).body.toString(), '<a/>')
})

test('board through the gateway: chosen names, close own only', async () => {
  const alice = await player('alice', 'Alice')
  await alice.vault.startOver()
  const bob = await player('bob', 'Bob')
  const posted = await alice.call('POST', REPO + '/issues', { title: '[Give] Headhunter', body: 'free <!-- loot-goblin-board:v1 -->' })
  assert.equal(posted.status, 201)
  const n = posted.body.number
  await bob.call('POST', `${REPO}/issues/${n}/comments`, { body: 'mine!' })
  const list = await bob.call('GET', REPO + '/issues?state=open&per_page=100&page=1')
  const issue = list.body.find(i => i.number === n)
  assert.equal(issue.user.login, 'Alice')
  assert.ok(issue.body.includes('<!-- loot-goblin-board:v1 -->'))
  const comments = await bob.call('GET', `${REPO}/issues/${n}/comments?per_page=50`)
  assert.equal(comments.body[0].user.login, 'Bob')
  const nope = await bob.call('PATCH', `${REPO}/issues/${n}`, { state: 'closed' })
  assert.equal(nope.status, 403)
  assert.equal((await alice.call('PATCH', `${REPO}/issues/${n}`, { state: 'closed', state_reason: 'completed' })).status, 200)
})

test('problem reports never reach the trade board with private sharing on', async () => {
  const alice = await player('alice', 'Alice')
  const bob = await player('bob', 'Bob')
  const before = env.DB.raw.prepare('SELECT COUNT(*) AS n FROM board').get().n
  // exactly what SyncServer's report job sends: look up its issue by label, then post one
  const lookup = await alice.call('GET', REPO + '/issues?state=open&labels=auto-report&per_page=100')
  assert.equal(lookup.status, 200)
  assert.deepEqual(lookup.body, [])
  const report = await alice.call('POST', REPO + '/issues', { title: '[bug] It broke', body: 'stack trace\n\n<!-- loot-goblin-report:abc123 -->', labels: ['auto-report'] })
  assert.equal(report.status, 403)
  // also refused without the label, or dressed up with the board marker
  assert.equal((await alice.call('POST', REPO + '/issues', { title: 'x', body: 'stack trace <!-- loot-goblin-report:abc123 -->' })).status, 403)
  assert.equal((await alice.call('POST', REPO + '/issues', { title: 'x', body: 'stack <!-- loot-goblin-report:abc123 --> <!-- loot-goblin-board:v1 -->' })).status, 403)
  assert.equal((await alice.call('POST', REPO + '/issues', { title: 'x', body: 'no board marker' })).status, 403)
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM board').get().n, before)
  const list = await bob.call('GET', REPO + '/issues?state=open&per_page=100&page=1')
  assert.ok(!list.body.some(i => i.title.includes('It broke') || i.body.includes('loot-goblin-report')))
  // the board itself still works
  assert.equal((await alice.call('POST', REPO + '/issues', { title: '[Give] Tabula', body: 'free <!-- loot-goblin-board:v1 -->' })).status, 201)
})

test('the gateway answers only on 127.0.0.1 under its random path', async () => {
  const alice = await player('alice', 'Alice')
  await alice.gw.start()
  try {
    const base = alice.gw.base
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/[A-Za-z0-9_-]{32}$/)
    const res = await new Promise((resolve) => {
      const u = new URL(base)
      import('node:http').then(({ request }) => {
        const r = request({ host: '127.0.0.1', port: u.port, path: '/nope/user', method: 'GET' }, (x) => { x.resume(); resolve(x.statusCode) })
        r.end()
      })
    })
    assert.equal(res, 404)
    const res2 = await new Promise((resolve) => {
      const u = new URL(base)
      import('node:http').then(({ request }) => {
        const r = request({ host: '127.0.0.1', port: u.port, path: u.pathname + '/user', method: 'GET', headers: { Authorization: 'Bearer ' + alice.token } }, (x) => {
          let d = ''; x.on('data', c => { d += c }); x.on('end', () => resolve({ status: x.statusCode, body: JSON.parse(d) }))
        })
        r.end()
      })
    })
    // this new "PC" has no keys yet: the sync is told what to do, over real HTTP
    assert.equal(res2.status, 409)
    assert.match(res2.body.message, /recovery code/)
  } finally {
    alice.gw.stop()
  }
})

test('30 Dec: the sign-in answer hands the Discord name to the app, not to Path of Building', async () => {
  const names = []
  const pl = await player('alice', 'Alice')
  const gw = new PrivateGateway(pl.vault, { player: () => 'Alice', root: () => 'poe1', loginBase: 'https://login.test', onDiscordName: (n) => names.push(n) })
  const real = globalThis.fetch
  globalThis.fetch = async () => Response.json({ access_token: 'orb_x', discord_name: 'Deathloom' })
  try {
    const r = await gw.route('POST', '/login/oauth/access_token', new URLSearchParams(), undefined, Buffer.from('grant_type=refresh_token'))
    assert.equal(r.body.access_token, 'orb_x')
    assert.equal(r.body.discord_name, undefined)
    assert.deepEqual(names, ['Deathloom'])
    globalThis.fetch = async () => Response.json({ access_token: 'orb_y', discord_name: '<b>x</b>' })
    await gw.route('POST', '/login/oauth/access_token', new URLSearchParams(), undefined, Buffer.from(''))
    assert.deepEqual(names, ['Deathloom'], 'a name a post could not show is dropped')
  } finally { globalThis.fetch = real }
})

test('settings sync: encrypted with a key friends never get, out of the build list, back on a new PC', async () => {
  const eve = await player('frank', 'Eve')
  const code = await eve.vault.setUp()
  await put(eve, 'poe1/Eve/Build.xml', '<e/>')
  const settings = JSON.stringify({ leagueId: 'Standard', widgets: [] })
  assert.equal(await eve.vault.loadSettings(), null)
  await eve.vault.saveSettings(Buffer.from(settings))
  await eve.vault.saveSettings(Buffer.from(settings.replace('Standard', 'Keepers'))) // second save replaces it
  assert.equal((await eve.vault.loadSettings()).toString(), settings.replace('Standard', 'Keepers'))
  // not a build: the gateway's tree shows only the build
  assert.deepEqual((await tree(eve)).map(e => e.path), ['poe1/Eve/Build.xml'])
  // the service only holds ciphertext
  const list = await eve.vault.call('GET', '/vault/me').then(r => r.json())
  for (const f of list.files) {
    const raw = Buffer.from(await (await eve.vault.call('GET', `/vault/${eve.store.peek().account}/${f.id}`)).arrayBuffer())
    assert.equal(raw.toString().includes('Keepers'), false)
  }
  // a friend Eve approves sees her build but not her settings
  const dave = await player('grace', 'Dave')
  await dave.vault.setUp()
  await dave.vault.requestAccess((await eve.vault.me(true)).shareCode, 'Dave')
  await eve.vault.approve((await eve.vault.requests()).incoming[0], 'Eve')
  dave.vault.forget()
  dave.vault.setToken(dave.token)
  const friend = (await dave.vault.friends())[0]
  const theirs = await dave.vault.listFriend(friend)
  assert.deepEqual(theirs.map(f => f.meta.path), ['Build.xml'])
  // a new PC with Eve's recovery code reads them back; removing deletes them
  const eve2 = await player('frank', 'Eve')
  await eve2.vault.restore(code)
  assert.equal((await eve2.vault.loadSettings()).toString(), settings.replace('Standard', 'Keepers'))
  await eve2.vault.removeSettings()
  assert.equal(await eve.vault.loadSettings(), null)
})
