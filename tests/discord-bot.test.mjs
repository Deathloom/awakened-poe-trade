// Orbhoarder Discord bot (worker/src/discord/): Discord's signature check, the commands and
// the poe.ninja price lookup, with Discord and poe.ninja faked.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/src/index.js'
import { verifyDiscordRequest, hexToBytes } from '../worker/src/discord/verify.js'
import { handleInteraction, HELP_TEXT, ratioText, leagueText, changelogText, isModerator, statusText, ninjaButton } from '../worker/src/discord/bot.js'
import {
  pickLeague, poe1Items, poe2Items, poe2ExaltedRate, findItems, priceLine, priceReply, loadPrices
} from '../worker/src/discord/price.js'
import { COMMANDS } from '../worker/src/discord/commands.js'
import { objectAround, nameHits, poe2Matches, coreRateFromText, poe1Matches, suggestFromTexts } from '../worker/src/discord/price.js'
import { d1 } from './d1-shim.mjs'
import { idsFromToml } from '../tools/discord-commands.mjs'

const enc = new TextEncoder()
const hex = b => Buffer.from(b).toString('hex')
const NOW = 1_800_000_000

const keys = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])
const PUBLIC_KEY = hex(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey)))

async function signed (payload, { ts = String(NOW), tamper = false } = {}) {
  const body = JSON.stringify(payload)
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, keys.privateKey, enc.encode(ts + body)))
  return new Request('https://orbhoarder-login.example.workers.dev/discord/interactions', {
    method: 'POST',
    headers: { 'x-signature-ed25519': hex(sig), 'x-signature-timestamp': ts, 'content-type': 'application/json' },
    body: tamper ? body.replace('}', ',"x":1}') : body
  })
}

const ENV = { DISCORD_PUBLIC_KEY: PUBLIC_KEY, DISCORD_CLIENT_ID: '1581440712896028683', DISCORD_GUILD_ID: '42' }
const TOKEN = 'aW50ZXJhY3Rpb246MTIzNDU2Nzg5MDpzZWNyZXQ'

function ctx () {
  const waits = []
  return { waitUntil: p => waits.push(p), done: () => Promise.all(waits) }
}

const POE1_BLOB = '{"currencyOverviews":[{"type":"Currency","lines":[' +
  '{"name":"Divine Orb","chaos":250,"graph":[]},{"name":"Chaos Orb","chaos":1,"graph":[]},' +
  '{"name":"Orb of Alteration","chaos":0.08,"graph":[]}]}],"itemOverviews":[{"type":"UniqueAccessory","lines":[' +
  '{"name":"Mageblood","variant":"Heavy Belt","chaos":40000,"graph":[]}]}]}'

const POE2_CURRENCY = {
  core: { primary: 'divine', rates: { exalted: 320, chaos: 40 } },
  items: [{ id: 'divine', name: 'Divine Orb' }, { id: 'exalted', name: 'Exalted Orb' }],
  lines: [{ id: 'divine', primaryValue: 1 }, { id: 'exalted', primaryValue: 0.003125 }]
}
const POE2_UNIQUES = {
  core: { primary: 'divine', rates: { exalted: 320 } },
  lines: [
    { name: 'Headhunter', baseType: 'Heavy Belt', primaryValue: 3, listingCount: 2, corrupted: true },
    { name: 'Headhunter', baseType: 'Heavy Belt', primaryValue: 2.5, listingCount: 9 }
  ]
}

function fakeNinja (log = []) {
  return async (url, init) => {
    log.push({ url, init })
    const u = new URL(url)
    if (u.hostname === 'discord.com') return new Response(null, { status: 200 })
    if (u.pathname.endsWith('/api/data/index-state')) {
      const game = u.pathname.split('/')[1]
      return Response.json({ economyLeagues: [{ name: game === 'poe2' ? 'Conquerors' : 'Covens' }, { name: 'Hardcore Covens' }] })
    }
    if (u.pathname === '/poe1/api/economy/current/dense/overviews') return new Response(POE1_BLOB)
    if (u.pathname.startsWith('/poe2/api/economy/exchange')) {
      return u.searchParams.get('type') === 'Currency' ? Response.json(POE2_CURRENCY) : Response.json({ lines: [] })
    }
    if (u.pathname.startsWith('/poe2/api/economy/stash')) {
      return u.searchParams.get('type') === 'UniqueAccessories' ? Response.json(POE2_UNIQUES) : Response.json({ lines: [] })
    }
    return new Response('nope', { status: 404 })
  }
}

test('signature: good, tampered, old, wrong key', async () => {
  const body = '{"type":1}'
  const sig = hex(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, keys.privateKey, enc.encode(String(NOW) + body))))
  assert.equal(await verifyDiscordRequest(PUBLIC_KEY, sig, String(NOW), body, NOW), true)
  assert.equal(await verifyDiscordRequest(PUBLIC_KEY, sig, String(NOW), body + ' ', NOW), false)
  assert.equal(await verifyDiscordRequest(PUBLIC_KEY, sig, String(NOW), body, NOW + 301), false)
  assert.equal(await verifyDiscordRequest('00'.repeat(32), sig, String(NOW), body, NOW), false)
  assert.equal(await verifyDiscordRequest(PUBLIC_KEY, 'zz', String(NOW), body, NOW), false)
  assert.equal(hexToBytes('abc'), null)
})

test('PING gets PONG; bad signature 401; no public key 503', async () => {
  let r = await handleInteraction(await signed({ type: 1 }), ENV, ctx(), { now: NOW, cache: null })
  assert.equal(r.status, 200)
  assert.deepEqual(await r.json(), { type: 1 })
  r = await handleInteraction(await signed({ type: 1 }, { tamper: true }), ENV, ctx(), { now: NOW, cache: null })
  assert.equal(r.status, 401)
  r = await handleInteraction(await signed({ type: 1 }, { ts: String(NOW - 1000) }), ENV, ctx(), { now: NOW, cache: null })
  assert.equal(r.status, 401)
  r = await handleInteraction(await signed({ type: 1 }), { ...ENV, DISCORD_PUBLIC_KEY: '' }, ctx(), { now: NOW, cache: null })
  assert.equal(r.status, 503)
})

test('the Worker routes /discord/interactions to the bot', async () => {
  const r = await worker.fetch(await signed({ type: 1 }), { ...ENV, DISCORD_PUBLIC_KEY: '' }, ctx())
  assert.equal(r.status, 503)
})

test('commands only answer in the Orbhoarder server', async () => {
  const r = await handleInteraction(await signed({ type: 2, guild_id: '7', token: TOKEN, data: { name: 'help' } }), ENV, ctx(), { now: NOW, cache: null })
  const j = await r.json()
  assert.equal(j.type, 4)
  assert.match(j.data.content, /only works in the Orbhoarder server/)
  assert.equal(j.data.flags, 64)
})

test('/help answers privately, with no mentions', async () => {
  const r = await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, data: { name: 'help' } }), ENV, ctx(), { now: NOW, cache: null })
  const j = await r.json()
  assert.equal(j.data.content, HELP_TEXT)
  assert.equal(j.data.flags, 64)
  assert.deepEqual(j.data.allowed_mentions, { parse: [] })
})

test('/download names the newest release', async () => {
  const doFetch = async () => Response.json({ tag_name: 'v1.0.113' })
  const r = await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, data: { name: 'download' } }), ENV, ctx(), { now: NOW, cache: null, fetch: doFetch })
  const j = await r.json()
  assert.match(j.data.content, /\*\*1\.0\.113\*\*/)
  assert.match(j.data.content, /releases\/latest/)
})

test('/price: thinking first, then the answer in the original message', async () => {
  const log = []
  const c = ctx()
  const r = await handleInteraction(await signed({
    type: 2, guild_id: '42', token: TOKEN,
    data: { name: 'price', options: [{ name: 'item', value: 'mageblood' }] }
  }), ENV, c, { now: NOW, cache: null, fetch: fakeNinja(log) })
  assert.deepEqual(await r.json(), { type: 5 })
  await c.done()
  const edit = log.find(x => x.url.includes('/webhooks/'))
  assert.ok(edit, 'edits the original reply')
  assert.equal(edit.url, `https://discord.com/api/v10/webhooks/1581440712896028683/${TOKEN}/messages/@original`)
  assert.equal(edit.init.method, 'PATCH')
  const body = JSON.parse(edit.init.body)
  assert.match(body.content, /PoE1 prices in Covens/)
  assert.match(body.content, /Mageblood \(Heavy Belt\): 160 divine \(≈ 40,000 chaos\)/)
  assert.deepEqual(body.allowed_mentions, { parse: [] })
  assert.ok(log.some(x => x.url.includes('league=Covens')))
  assert.ok(log.every(x => x.url.includes('discord.com') || x.init.headers['User-Agent'].startsWith('Orbhoarder')))
})

test('/price PoE2 reads the exchange and unique lists', async () => {
  const log = []
  const c = ctx()
  await handleInteraction(await signed({
    type: 2, guild_id: '42', token: TOKEN,
    data: { name: 'price', options: [{ name: 'item', value: 'Headhunter' }, { name: 'game', value: 'poe2' }] }
  }), ENV, c, { now: NOW, cache: null, fetch: fakeNinja(log) })
  await c.done()
  const body = JSON.parse(log.find(x => x.url.includes('/webhooks/')).init.body)
  assert.match(body.content, /PoE2 prices in Conquerors/)
  assert.match(body.content, /Headhunter \(Heavy Belt\): 2\.5 divine \(≈ 800 exalted\)/)
})

test('/price when poe.ninja is down says so', async () => {
  const log = []
  const c = ctx()
  const down = async (url, init) => {
    log.push({ url, init })
    return url.includes('discord.com') ? new Response(null) : new Response('', { status: 503 })
  }
  await handleInteraction(await signed({
    type: 2, guild_id: '42', token: TOKEN, data: { name: 'price', options: [{ name: 'item', value: 'divine' }] }
  }), { ...ENV, POE1_LEAGUE: 'Covens' }, c, { now: NOW, cache: null, fetch: down })
  await c.done()
  const body = JSON.parse(log.find(x => x.url.includes('/webhooks/')).init.body)
  assert.match(body.content, /could not be reached/)
})

test('/price refuses a one-letter search and a bad token', async () => {
  let r = await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, data: { name: 'price', options: [{ name: 'item', value: 'x' }] } }), ENV, ctx(), { now: NOW, cache: null })
  assert.match((await r.json()).data.content, /at least 2 letters/)
  r = await handleInteraction(await signed({ type: 2, guild_id: '42', token: '../x', data: { name: 'price', options: [{ name: 'item', value: 'divine' }] } }), ENV, ctx(), { now: NOW, cache: null })
  assert.equal(r.status, 400)
})

test('league, parsing and matching', async () => {
  assert.equal(pickLeague({ economyLeagues: [{ name: 'Hardcore Covens' }, { name: 'Covens' }] }, 'x'), 'Covens')
  assert.equal(pickLeague(null, 'Fallback'), 'Fallback')
  assert.equal(pickLeague({ economyLeagues: [{ name: 'Standard' }] }, ''), '')
  const p1 = poe1Items(POE1_BLOB)
  assert.equal(p1.length, 4)
  const p2 = poe2Items(POE2_UNIQUES, false)
  assert.deepEqual(p2, [{ name: 'Headhunter', variant: 'Heavy Belt', divine: 2.5 }])
  assert.equal(poe2ExaltedRate(POE2_CURRENCY), 320)
  assert.equal(poe2Items(POE2_CURRENCY, true).length, 2)
  // exact first, then starts with, then contains
  const hits = findItems(p1, 'orb')
  assert.deepEqual(hits.map(h => h.name), ['Orb of Alteration', 'Divine Orb', 'Chaos Orb'])
  assert.equal(findItems(p1, 'Chaos Orb')[0].name, 'Chaos Orb')
  assert.deepEqual(findItems(p1, 'a'), [])
  assert.equal(priceLine({ name: 'Orb of Alteration', chaos: 0.08 }, 'poe1', 250), 'Orb of Alteration: 0.08 chaos')
  assert.equal(priceLine({ name: 'Exalted Orb', divine: 0.003125 }, 'poe2', 320), 'Exalted Orb: 1 exalted')
  assert.match(priceReply('poe1', 'Covens', 'zzz', p1, 250), /No PoE1 price on poe.ninja for "zzz"/)
  assert.match(priceReply('poe2', '', 'x', [], undefined), /couldn't find the current PoE2 league/)
})

test('loadPrices uses the fallback league when poe.ninja has none', async () => {
  const seen = []
  const doFetch = async (url) => {
    seen.push(url)
    if (url.endsWith('index-state')) return Response.json({ economyLeagues: [] })
    return new Response(POE1_BLOB)
  }
  const r = await loadPrices('poe1', { POE1_LEAGUE: 'Covens' }, doFetch, null)
  assert.equal(r.league, 'Covens')
  assert.equal(r.rate, 250)
})

test('command list is valid for Discord', () => {
  const names = new Set()
  for (const c of COMMANDS) {
    assert.match(c.name, /^[a-z0-9_-]{1,32}$/)
    assert.ok(c.description.length >= 1 && c.description.length <= 100, c.name)
    assert.ok(!names.has(c.name))
    names.add(c.name)
    for (const o of c.options ?? []) {
      assert.match(o.name, /^[a-z0-9_-]{1,32}$/)
      assert.ok(o.description.length <= 100, o.name)
    }
  }
  assert.deepEqual([...names], ['price', 'download', 'claim', 'help', 'ratio', 'league', 'changelog', 'status'])
  assert.equal(COMMANDS.find(c => c.name === 'price').options[0].autocomplete, true)
  assert.equal(COMMANDS.find(c => c.name === 'status').default_member_permissions, '32')
})

test('command registration reads the ids from wrangler.toml', () => {
  const toml = 'DISCORD_CLIENT_ID = "1581440712896028683"\nDISCORD_GUILD_ID = "1581442326834716684"\n'
  assert.deepEqual(idsFromToml(toml), { app: '1581440712896028683', guild: '1581442326834716684' })
  assert.deepEqual(idsFromToml(''), { app: undefined, guild: undefined })
})

test('text search: key order, nested objects, special characters, case', () => {
  const text = '{"core":{"rates":{"exalted":320},"primary":"divine"},"lines":[' +
    '{"sparkLine":{"data":[1,2]},"primaryValue":4,"name":"Atziri\'s (Splendour)","baseType":"Sacrificial Garb","listingCount":3},' +
    '{"name":"Headhunter","primaryValue":2.5,"baseType":"Heavy Belt","listingCount":9,"sparkLine":{"data":[1]}}]}'
  const at = text.indexOf('"name":"Headhunter"')
  assert.equal(objectAround(text, at).primaryValue, 2.5)
  assert.deepEqual(poe2Matches(text, false, "atziri's (splendour)"), [{ name: "Atziri's (Splendour)", variant: 'Sacrificial Garb', divine: 4 }])
  assert.deepEqual(poe2Matches(text, false, 'HEADHUNT').map(x => x.divine), [2.5])
  assert.deepEqual(nameHits(text, '.*'), [], 'the search text is not a pattern')
  assert.equal(coreRateFromText(text), 320)
  // braces and quotes inside other strings don't confuse it
  const odd = '{"lines":[{"flavourText":"a } b { \\"c\\" }","name":"Odd One","primaryValue":1.5,"explicitModifiers":[{"text":"+{1} to x"}]}]}'
  assert.deepEqual(poe2Matches(odd, false, 'odd one'), [{ name: 'Odd One', variant: undefined, divine: 1.5 }])
  // many corrupted lines don't crowd out the clean one
  const many = '{"lines":[' + Array.from({ length: 30 }, (_, k) => `{"name":"Mirror Thing","primaryValue":${k + 10},"corrupted":true,"listingCount":${50 - k}}`).join(',') + ',{"name":"Mirror Thing","primaryValue":3,"listingCount":1}]}'
  assert.deepEqual(poe2Matches(many, false, 'mirror thing').map(x => x.divine), [3])
  // exchange list: the name lives in items, the price in lines by id
  const ex = JSON.stringify(POE2_CURRENCY)
  assert.deepEqual(poe2Matches(ex, true, 'divine'), [{ name: 'Divine Orb', divine: 1 }])
  // PoE1: exact name first among many
  assert.equal(poe1Matches(POE1_BLOB, 'orb').length, 3)
})

test('/price logs each run in D1 with no ids or search text', async () => {
  const DB = d1()
  const c = ctx()
  await handleInteraction(await signed({
    type: 2, guild_id: '42', token: TOKEN, member: { user: { id: '219820285749100554' } },
    data: { name: 'price', options: [{ name: 'item', value: 'mageblood' }] }
  }), { ...ENV, DB }, c, { now: NOW, cache: null, fetch: fakeNinja() })
  await c.done()
  const rows = DB.raw.prepare('SELECT * FROM bot_log').all()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].outcome, 'ok')
  assert.match(rows[0].detail, /^lists 1\/1, items 1, reply 200, \d+ ms$/)
  assert.ok(!JSON.stringify(rows).includes('mageblood') && !JSON.stringify(rows).includes('219820285749100554'))
})

test('/price records a reply Discord refused', async () => {
  const DB = d1()
  const c = ctx()
  const ninja = fakeNinja()
  const doFetch = async (url, init) => url.includes('discord.com') ? new Response('{}', { status: 404 }) : ninja(url, init)
  await handleInteraction(await signed({
    type: 2, guild_id: '42', token: TOKEN, data: { name: 'price', options: [{ name: 'item', value: 'Headhunter' }, { name: 'game', value: 'poe2' }] }
  }), { ...ENV, DB }, c, { now: NOW, cache: null, fetch: doFetch })
  await c.done()
  const row = DB.raw.prepare('SELECT * FROM bot_log').get()
  assert.equal(row.outcome, 'reply-failed')
  assert.match(row.detail, /lists 23\/23, items 1, reply 404/)
})

test('/price stays under the 50 subrequests a Worker may make, cold and warm', async () => {
  // Workers count every fetch and every Cache API call as a subrequest
  let calls = 0
  const store = new Map()
  const cache = {
    async match (req) { calls++; const v = store.get(req.url); return v ? new Response(v) : undefined },
    async put (req, res) { calls++; store.set(req.url, await res.text()) }
  }
  const ninja = fakeNinja()
  const doFetch = async (url, init) => { calls++; return ninja(url, init) }
  const run = async () => {
    calls = 0
    const c = ctx()
    await handleInteraction(await signed({
      type: 2, guild_id: '42', token: TOKEN, data: { name: 'price', options: [{ name: 'item', value: 'Headhunter' }, { name: 'game', value: 'poe2' }] }
    }), ENV, c, { now: NOW, cache, fetch: doFetch })
    await c.done()
    return calls
  }
  const cold = await run()
  const warm = await run()
  assert.ok(cold <= 30, `cold run made ${cold} subrequests`)
  assert.ok(warm <= 4, `warm run made ${warm} subrequests`)
})

// ---- 30 Dec 2026: autocomplete, /ratio, /league, /changelog, /status, poe.ninja button ----

function memCache () {
  const m = new Map()
  return { match: async r => m.has(r.url) ? new Response(m.get(r.url)) : undefined, put: async (r, res) => { m.set(r.url, await res.text()) }, m }
}

test('autocomplete: names from the cached lists only, best first, never a fetch', async () => {
  assert.deepEqual(suggestFromTexts([POE1_BLOB], 'orb'), ['Orb of Alteration', 'Chaos Orb', 'Divine Orb'])
  assert.deepEqual(suggestFromTexts([POE1_BLOB], 'd'), [])
  const cache = memCache()
  const log = []
  const doFetch = fakeNinja(log)
  // cold: nothing cached, no fetch, empty choices
  let r = await handleInteraction(await signed({ type: 4, guild_id: '42', data: { name: 'price', options: [{ name: 'item', value: 'mage', focused: true }] } }), ENV, ctx(), { now: NOW, cache, fetch: doFetch })
  assert.deepEqual(await r.json(), { type: 8, data: { choices: [] } })
  assert.equal(log.length, 0)
  // warm it with one /price, then autocomplete finds Mageblood
  const c = ctx()
  await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, data: { name: 'price', options: [{ name: 'item', value: 'divine' }] } }), ENV, c, { now: NOW, cache, fetch: doFetch })
  await c.done()
  const before = log.length
  r = await handleInteraction(await signed({ type: 4, guild_id: '42', data: { name: 'price', options: [{ name: 'item', value: 'mage', focused: true }] } }), ENV, ctx(), { now: NOW, cache, fetch: doFetch })
  assert.deepEqual(await r.json(), { type: 8, data: { choices: [{ name: 'Mageblood', value: 'Mageblood' }] } })
  assert.equal(log.length, before)
})

test('/price answers carry a poe.ninja link button', async () => {
  const log = []
  const c = ctx()
  await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, data: { name: 'price', options: [{ name: 'item', value: 'mageblood' }] } }), ENV, c, { now: NOW, cache: null, fetch: fakeNinja(log) })
  await c.done()
  const body = JSON.parse(log.find(x => x.url.includes('/webhooks/')).init.body)
  assert.deepEqual(body.components, ninjaButton('poe1'))
  assert.equal(body.components[0].components[0].url, 'https://poe.ninja/poe1/economy')
})

test('/ratio: both games in one answer', async () => {
  const log = []
  const c = ctx()
  const r = await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, data: { name: 'ratio' } }), ENV, c, { now: NOW, cache: null, fetch: fakeNinja(log) })
  assert.deepEqual(await r.json(), { type: 5 })
  await c.done()
  const body = JSON.parse(log.find(x => x.url.includes('/webhooks/')).init.body)
  assert.match(body.content, /PoE1\*\* \(Covens\): 1 divine ≈ 250 chaos/)
  assert.match(body.content, /PoE2\*\* \(Conquerors\): 1 divine ≈ 320 exalted/)
  assert.match(ratioText({ league: '', rate: undefined }, { league: 'X', rate: 2 }), /PoE1\*\*: no poe.ninja rate/)
})

test('/league: current leagues and the next ones from wrangler.toml', async () => {
  const log = []
  const c = ctx()
  await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, data: { name: 'league' } }), { ...ENV, NEXT_LEAGUE_POE1: '3.31 on 6 March' }, c, { now: NOW, cache: null, fetch: fakeNinja(log) })
  await c.done()
  const body = JSON.parse(log.find(x => x.url.includes('/webhooks/')).init.body)
  assert.match(body.content, /PoE1\*\*: Covens · next: 3\.31 on 6 March/)
  assert.match(body.content, /PoE2\*\*: Conquerors$/m)
  assert.match(leagueText('', '', {}), /not found on poe.ninja/)
})

test('/changelog: newest release notes, small print dropped, trimmed', () => {
  const t = changelogText({ tag_name: 'v1.0.115', body: '**Orbhoarder 1.0.115**\n\n### Added\n- **Price check:** new.\n\n<sub>Built from abc1234.</sub>\n' })
  assert.match(t, /^\*\*Orbhoarder 1\.0\.115\*\*/)
  assert.ok(!t.includes('<sub>'))
  assert.match(t, /releases\/tag\/v1\.0\.115$/)
  assert.ok(changelogText({ tag_name: 'v1', body: 'x\n'.repeat(2000) }).length <= 1900)
  assert.match(changelogText(null), /could not read/)
})

test('/status: moderators only, counts from bot_log', async () => {
  assert.equal(isModerator({ permissions: String(1 << 5) }), true)
  assert.equal(isModerator({ permissions: String(1 << 3) }), true)
  assert.equal(isModerator({ permissions: '0' }), false)
  assert.equal(isModerator(undefined), false)
  let r = await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, member: { permissions: '0' }, data: { name: 'status' } }), ENV, ctx(), { now: NOW, cache: null })
  assert.match((await r.json()).data.content, /Only moderators/)
  const DB = d1()
  await DB.prepare('INSERT INTO bot_log (at, cmd, game, outcome, detail) VALUES (?, ?, ?, ?, ?)').bind(NOW - 60, 'price', 'poe1', 'ok', '').run()
  await DB.prepare('INSERT INTO bot_log (at, cmd, game, outcome, detail) VALUES (?, ?, ?, ?, ?)').bind(NOW - 60, 'price', 'poe1', 'ninja-failed', '').run()
  r = await handleInteraction(await signed({ type: 2, guild_id: '42', token: TOKEN, member: { permissions: '32' }, data: { name: 'status' } }), { ...ENV, DB }, ctx(), { now: NOW, cache: null })
  const j = await r.json()
  assert.equal(j.data.flags, 64)
  assert.match(j.data.content, /price · ninja-failed: 1/)
  assert.match(j.data.content, /1 failed/)
  assert.match(await statusText({}, NOW), /not set up/)
})

// idea L3 (30 Dec 2026): fixed poe.ninja samples give fixed /price replies, so a change to the
// wording, rounding or order of a reply shows up here. Update the text only on purpose.
test('/price reply snapshots from fixed poe.ninja samples', () => {
  const blob = '{"lines":[{"name":"Mageblood","variant":"Heavy Belt","chaos":41000.4},{"name":"Divine Orb","chaos":205.3},{"name":"Headhunter","variant":"Leather Belt","chaos":9800},{"name":"Chaos Orb","chaos":1},{"name":"Orb of Alchemy","chaos":0.25},{"name":"Magebane","chaos":12.5}]}'
  const ex = { core: { primary: 'divine', rates: { exalted: 412.5 } }, items: [{ id: 'div', name: 'Divine Orb' }, { id: 'ex', name: 'Exalted Orb' }, { id: 'pr', name: "Perfect Jeweller's Orb" }], lines: [{ id: 'div', primaryValue: 1 }, { id: 'ex', primaryValue: 0.0024 }, { id: 'pr', primaryValue: 3.25 }] }
  const uni = { lines: [{ name: "Prospero's Coin", baseType: 'Gold Ring', primaryValue: 18.6, listingCount: 40 }, { name: "Prospero's Coin", baseType: 'Gold Ring', primaryValue: 99, listingCount: 2, corrupted: true }] }
  const p1 = poe1Items(blob)
  const rate1 = p1.find(i => i.name === 'Divine Orb').chaos
  const p2 = [...poe2Items(ex, true), ...poe2Items(uni, false)]
  const r2 = poe2ExaltedRate(ex)
  assert.equal(priceReply('poe1', 'Covens', 'mage', p1, rate1),
    '**PoE1 prices in Covens** (poe.ninja)\n- Mageblood (Heavy Belt): 200 divine (≈ 41,000 chaos)\n- Magebane: 12.5 chaos')
  assert.equal(priceReply('poe1', 'Covens', 'alchemy', p1, rate1),
    '**PoE1 prices in Covens** (poe.ninja)\n- Orb of Alchemy: 0.25 chaos')
  assert.equal(priceReply('poe2', 'Dawn of the Hunt', 'orb', p2, r2),
    "**PoE2 prices in Dawn of the Hunt** (poe.ninja)\n- Perfect Jeweller's Orb: 3.25 divine (≈ 1,341 exalted)\n- Divine Orb: 1 divine (≈ 413 exalted)\n- Exalted Orb: 0.99 exalted")
  assert.equal(priceReply('poe2', 'Dawn of the Hunt', "prospero's coin", p2, r2),
    "**PoE2 prices in Dawn of the Hunt** (poe.ninja)\n- Prospero's Coin (Gold Ring): 18.6 divine (≈ 7,673 exalted)", 'the corrupted copy is left out')
  assert.equal(priceReply('poe2', 'Dawn of the Hunt', 'zzz', p2, r2),
    'No PoE2 price on poe.ninja for "zzz" in Dawn of the Hunt. Check the spelling, or try part of the name. Rare items have no poe.ninja price.')
  assert.equal(priceReply('poe1', '', 'mage', p1, rate1), "I couldn't find the current PoE1 league on poe.ninja. Try again later.")
})
