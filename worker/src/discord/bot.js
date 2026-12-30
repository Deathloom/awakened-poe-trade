// Orbhoarder Discord bot (slash commands over HTTPS, no always-on connection). Discord sends
// each command to POST /discord/interactions; the Worker checks Discord's signature, answers
// at once ("thinking…") and fills in the answer within the next seconds. The Worker holds no
// bot token: follow-ups go to the interaction's own webhook, which needs only its token.
// Tested in tests/discord-bot.test.mjs.

import { verifyDiscordRequest } from './verify.js'
import { loadPrices, priceReply, suggestNames, pickLeague, ninjaIndexUrl } from './price.js'
import { claimRole } from '../v2/milestones.js'

const API = 'https://discord.com/api/v10'
const RELEASES = 'https://github.com/Deathloom/awakened-poe-trade/releases'
// no @everyone, roles or user pings from anything the bot repeats
const NO_MENTIONS = { parse: [] }

const PING = 1
const APPLICATION_COMMAND = 2
const AUTOCOMPLETE = 4
const PONG = 1
const CHANNEL_MESSAGE = 4
const DEFERRED_CHANNEL_MESSAGE = 5
const AUTOCOMPLETE_RESULT = 8
const EPHEMERAL = 64
// member permission bits that make someone a moderator for /status
const ADMINISTRATOR = 1n << 3n
const MANAGE_GUILD = 1n << 5n

function reply (data) {
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
}

function message (content, ephemeral = false) {
  return reply({ type: CHANNEL_MESSAGE, data: { content, allowed_mentions: NO_MENTIONS, ...(ephemeral ? { flags: EPHEMERAL } : {}) } })
}

export const HELP_TEXT = [
  '**Orbhoarder bot**',
  '- `/price item:<name>`: poe.ninja price for an item. Add `game:PoE2` for Path of Exile 2.',
  '- `/ratio`: what a Divine Orb is worth right now (chaos in PoE1, exalted in PoE2).',
  '- `/league`: the current PoE1 and PoE2 leagues, and the next ones once announced.',
  '- `/download`: where to get Orbhoarder, and the newest version.',
  '- `/changelog`: what changed in the newest Orbhoarder.',
  '- `/claim code:<code>`: get a milestone role with the code Orbhoarder shows you (Settings → Milestones and Discord).',
  '- `/help`: this list.',
  'Prices are poe.ninja averages for the current league, not live trade listings.'
].join('\n')

function option (data, name) {
  const o = (data && Array.isArray(data.options) ? data.options : []).find(x => x && x.name === name)
  return o ? o.value : undefined
}

// 30 Dec 2026 (idea B6): a link button under /price answers
export function ninjaButton (game) {
  return [{ type: 1, components: [{ type: 2, style: 5, label: `Open poe.ninja (${game === 'poe2' ? 'PoE2' : 'PoE1'})`, url: `https://poe.ninja/${game === 'poe2' ? 'poe2' : 'poe1'}/economy` }] }]
}

async function editOriginal (env, token, content, doFetch, components) {
  const res = await doFetch(`${API}/webhooks/${env.DISCORD_CLIENT_ID}/${token}/messages/@original`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (https://github.com/Deathloom/awakened-poe-trade, 1)' },
    body: JSON.stringify({ content: content.slice(0, 1900), allowed_mentions: NO_MENTIONS, ...(components ? { components } : {}) }),
    signal: AbortSignal.timeout(8000)
  })
  return res.status
}

// one row in D1 bot_log (no ids, names or search text); never fails the command
export async function logRun (env, cmd, game, outcome, detail, nowSeconds) {
  if (!env.DB) return
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO bot_log (at, cmd, game, outcome, detail) VALUES (?, ?, ?, ?, ?)').bind(nowSeconds, cmd, game, outcome, String(detail).slice(0, 200)),
      env.DB.prepare('DELETE FROM bot_log WHERE at < ?').bind(nowSeconds - 7 * 24 * 3600)
    ])
  } catch {}
}

async function priceFollowUp (env, token, game, query, doFetch, cache, nowSeconds) {
  const started = Date.now()
  let text
  let outcome = 'ok'
  let detail = ''
  try {
    const { league, items, rate, lists } = await loadPrices(game, env, doFetch, cache, query)
    text = priceReply(game, league, query, items, rate)
    outcome = !league ? 'no-league' : items.length ? 'ok' : 'no-match'
    detail = `lists ${lists ?? '?'}, items ${items.length}`
  } catch (e) {
    text = 'poe.ninja could not be reached just now. Try again in a few minutes.'
    outcome = 'ninja-failed'
    detail = String((e && e.message) || e).slice(0, 80)
  }
  let status = 0
  try { status = await editOriginal(env, token, text, doFetch, outcome === 'ok' ? ninjaButton(game) : undefined) } catch (e) { detail += `, reply error ${String(e && e.name)}` }
  if (status < 200 || status >= 300) outcome = 'reply-failed'
  await logRun(env, 'price', game, outcome, `${detail}, reply ${status}, ${Date.now() - started} ms`, nowSeconds)
}

// 30 Dec 2026 (idea B3): /ratio, a Divine Orb in chaos (PoE1) and exalted (PoE2)
export function ratioText (poe1, poe2) {
  const line = (g, r, unit) => r.rate ? `- **${g}** (${r.league}): 1 divine ≈ ${Math.round(r.rate).toLocaleString('en-US')} ${unit}` : `- **${g}**: no poe.ninja rate right now`
  return ['**Divine Orb right now** (poe.ninja)', line('PoE1', poe1, 'chaos'), line('PoE2', poe2, 'exalted')].join('\n')
}

async function ratioFollowUp (env, token, doFetch, cache, nowSeconds) {
  const one = async game => {
    try { const r = await loadPrices(game, env, doFetch, cache, 'Divine Orb'); return { league: r.league, rate: r.rate } } catch { return { league: '', rate: undefined } }
  }
  const poe1 = await one('poe1')
  const poe2 = await one('poe2')
  let status = 0
  try { status = await editOriginal(env, token, ratioText(poe1, poe2), doFetch) } catch {}
  await logRun(env, 'ratio', 'both', poe1.rate || poe2.rate ? 'ok' : 'ninja-failed', `reply ${status}`, nowSeconds)
}

// 30 Dec 2026 (idea B4): /league, from poe.ninja's league list; the next leagues come from
// NEXT_LEAGUE_POE1 / NEXT_LEAGUE_POE2 in wrangler.toml (free text, e.g. "3.31 on 6 March")
export function leagueText (poe1, poe2, env) {
  const line = (g, name, next) => `- **${g}**: ${name || 'not found on poe.ninja'}${next ? ` · next: ${next}` : ''}`
  return ['**Current leagues**', line('PoE1', poe1, String(env.NEXT_LEAGUE_POE1 ?? '').slice(0, 80)), line('PoE2', poe2, String(env.NEXT_LEAGUE_POE2 ?? '').slice(0, 80))].join('\n')
}

async function cachedJson (doFetch, cache, url, ttl, headers) {
  const req = new Request(url)
  let res = cache ? await cache.match(req) : undefined
  if (!res) {
    res = await doFetch(url, { headers, signal: AbortSignal.timeout(8000) })
    if (res.ok && cache) await cache.put(req, new Response(await res.clone().text(), { headers: { 'Cache-Control': `public, max-age=${ttl}` } }))
  }
  return res.ok ? await res.json() : null
}

async function leagueFollowUp (env, token, doFetch, cache, nowSeconds) {
  const name = async game => {
    try { return pickLeague(await cachedJson(doFetch, cache, ninjaIndexUrl(game), 3600, { 'User-Agent': 'Orbhoarder-Discord-bot', Accept: 'application/json' }), game === 'poe2' ? env.POE2_LEAGUE : env.POE1_LEAGUE) } catch { return '' }
  }
  const text = leagueText(await name('poe1'), await name('poe2'), env)
  let status = 0
  try { status = await editOriginal(env, token, text, doFetch) } catch {}
  await logRun(env, 'league', 'both', 'ok', `reply ${status}`, nowSeconds)
}

// 30 Dec 2026 (idea B5): /changelog, the newest release's notes (written from CHANGELOG.md)
export function changelogText (release) {
  const tag = release && typeof release.tag_name === 'string' ? release.tag_name.replace(/^v/, '') : ''
  if (!tag) return 'I could not read the newest release just now. All changes: https://github.com/Deathloom/awakened-poe-trade/blob/master/CHANGELOG.md'
  let body = String(release.body ?? '').replace(/<sub>[\s\S]*?<\/sub>/g, '').replace(/\n{3,}/g, '\n\n').trim()
  if (body.length > 1500) body = body.slice(0, body.lastIndexOf('\n', 1500) > 0 ? body.lastIndexOf('\n', 1500) : 1500) + '\n…'
  return `**Orbhoarder ${tag}**\n${body}\n${RELEASES}/tag/v${tag}`.slice(0, 1900)
}

async function changelogFollowUp (env, token, doFetch, cache, nowSeconds) {
  let release = null
  try { release = await cachedJson(doFetch, cache, 'https://api.github.com/repos/Deathloom/awakened-poe-trade/releases/latest', 900, { 'User-Agent': 'Orbhoarder-Discord-bot', Accept: 'application/vnd.github+json' }) } catch {}
  let status = 0
  try { status = await editOriginal(env, token, changelogText(release), doFetch) } catch {}
  await logRun(env, 'changelog', 'both', release ? 'ok' : 'github-failed', `reply ${status}`, nowSeconds)
}

// 30 Dec 2026 (idea B9): /status for moderators: the bot's last 24 hours from bot_log
export function isModerator (member) {
  try { const p = BigInt(member?.permissions ?? '0'); return (p & ADMINISTRATOR) !== 0n || (p & MANAGE_GUILD) !== 0n } catch { return false }
}

export async function statusText (env, nowSeconds) {
  if (!env.DB) return 'The bot log (D1) is not set up.'
  try {
    const { results } = await env.DB.prepare('SELECT cmd, outcome, COUNT(*) AS n FROM bot_log WHERE at >= ? GROUP BY cmd, outcome ORDER BY cmd, outcome').bind(nowSeconds - 24 * 3600).all()
    if (!results?.length) return '**Bot, last 24 hours:** no commands run.'
    const bad = results.filter(r => r.outcome !== 'ok' && r.outcome !== 'no-match').reduce((a, r) => a + r.n, 0)
    return ['**Bot, last 24 hours**', ...results.map(r => `- ${r.cmd} · ${r.outcome}: ${r.n}`), bad ? `${bad} failed. Details: SELECT * FROM bot_log ORDER BY at DESC LIMIT 20` : 'Nothing failed.'].join('\n')
  } catch { return 'Could not read the bot log just now.' }
}

async function downloadText (doFetch, cache) {
  let version = ''
  try {
    const url = 'https://api.github.com/repos/Deathloom/awakened-poe-trade/releases/latest'
    const req = new Request(url)
    let res = cache ? await cache.match(req) : undefined
    if (!res) {
      res = await doFetch(url, { headers: { 'User-Agent': 'Orbhoarder-Discord-bot', Accept: 'application/vnd.github+json' } })
      if (res.ok && cache) await cache.put(req, new Response(await res.clone().text(), { headers: { 'Cache-Control': 'public, max-age=900' } }))
    }
    if (res.ok) {
      const tag = (await res.json()).tag_name
      if (typeof tag === 'string' && /^v?\d+\.\d+\.\d+$/.test(tag)) version = tag.replace(/^v/, '')
    }
  } catch {}
  return (version ? `The newest Orbhoarder is **${version}**. ` : '') +
    `Download the Setup .exe from ${RELEASES}/latest (Windows). The app updates itself after that.`
}

// returns a Response for Discord; slow work is handed to ctx.waitUntil
export async function handleInteraction (request, env, ctx, deps = {}) {
  const doFetch = deps.fetch ?? fetch
  const cache = deps.cache === undefined ? (typeof caches !== 'undefined' ? caches.default : null) : deps.cache
  const nowSeconds = deps.now ?? Math.floor(Date.now() / 1000)

  if (!env.DISCORD_PUBLIC_KEY) return new Response('Discord bot not set up yet', { status: 503 })
  const body = await request.text()
  if (body.length > 64 * 1024) return new Response('Too large', { status: 413 })
  const ok = await verifyDiscordRequest(env.DISCORD_PUBLIC_KEY,
    request.headers.get('x-signature-ed25519') ?? '', request.headers.get('x-signature-timestamp') ?? '', body, nowSeconds)
  if (!ok) return new Response('Bad request signature', { status: 401 })

  let i
  try { i = JSON.parse(body) } catch { return new Response('Bad JSON', { status: 400 }) }
  if (i.type === PING) return reply({ type: PONG })
  if (i.type !== APPLICATION_COMMAND && i.type !== AUTOCOMPLETE) return new Response('Not handled', { status: 400 })
  // only in Gerhard's server (the bot isn't public, this is a second lock)
  if (env.DISCORD_GUILD_ID && i.guild_id !== env.DISCORD_GUILD_ID) {
    return message('This bot only works in the Orbhoarder server.', true)
  }

  const name = i.data && i.data.name
  // 30 Dec 2026 (idea B1): item names as you type /price, from what /price already cached
  if (i.type === AUTOCOMPLETE) {
    let names = []
    if (name === 'price') {
      const focused = (Array.isArray(i.data.options) ? i.data.options : []).find(o => o && o.focused)
      const game = option(i.data, 'game') === 'poe2' ? 'poe2' : 'poe1'
      try { names = await suggestNames(game, env, cache, String(focused?.value ?? '').slice(0, 80)) } catch {}
    }
    return reply({ type: AUTOCOMPLETE_RESULT, data: { choices: names.map(n => ({ name: n, value: n })) } })
  }
  const deferred = (work) => {
    if (typeof i.token !== 'string' || !/^[\w.-]{20,500}$/.test(i.token)) return new Response('Bad token', { status: 400 })
    ctx.waitUntil(work(i.token))
    return reply({ type: DEFERRED_CHANNEL_MESSAGE })
  }
  if (name === 'ratio') return deferred(t => ratioFollowUp(env, t, doFetch, cache, nowSeconds))
  if (name === 'league') return deferred(t => leagueFollowUp(env, t, doFetch, cache, nowSeconds))
  if (name === 'changelog') return deferred(t => changelogFollowUp(env, t, doFetch, cache, nowSeconds))
  if (name === 'status') {
    if (!isModerator(i.member)) return message('Only moderators can use /status.', true)
    return message(await statusText(env, nowSeconds), true)
  }
  // 30 Dec 2026 (idea A7): /claim code:<from the app> asks for a milestone role. The Discord
  // user id is kept only until the Discord posts workflow gives the role (about an hour).
  if (name === 'claim') {
    const userId = i.member?.user?.id ?? i.user?.id
    if (!env.DB) return message('Milestone roles are not set up yet.', true)
    let r = { ok: false }
    try { r = await claimRole(env.DB, option(i.data, 'code'), userId) } catch {}
    return message(r.ok ? `Thanks! You get the ${r.role ?? 'milestone'} role within the hour.` : 'That code didn\'t work. Copy it again from Orbhoarder (Settings → Milestones and Discord); each code works once.', true)
  }
  if (name === 'help') return message(HELP_TEXT, true)
  if (name === 'download') return message(await downloadText(doFetch, cache))
  if (name === 'price') {
    const query = String(option(i.data, 'item') ?? '').slice(0, 80).trim()
    const game = option(i.data, 'game') === 'poe2' ? 'poe2' : 'poe1'
    if (query.length < 2) return message('Type at least 2 letters of the item name.', true)
    if (typeof i.token !== 'string' || !/^[\w.-]{20,500}$/.test(i.token)) return new Response('Bad token', { status: 400 })
    ctx.waitUntil(priceFollowUp(env, i.token, game, query, doFetch, cache, nowSeconds))
    return reply({ type: DEFERRED_CHANNEL_MESSAGE })
  }
  return message('I don\'t know that command yet. Try /help.', true)
}
