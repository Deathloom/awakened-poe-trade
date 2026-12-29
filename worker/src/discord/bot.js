// Orbhoarder Discord bot (slash commands over HTTPS, no always-on connection). Discord sends
// each command to POST /discord/interactions; the Worker checks Discord's signature, answers
// at once ("thinking…") and fills in the answer within the next seconds. The Worker holds no
// bot token: follow-ups go to the interaction's own webhook, which needs only its token.
// Tested in tests/discord-bot.test.mjs.

import { verifyDiscordRequest } from './verify.js'
import { loadPrices, priceReply } from './price.js'

const API = 'https://discord.com/api/v10'
const RELEASES = 'https://github.com/Deathloom/awakened-poe-trade/releases'
// no @everyone, roles or user pings from anything the bot repeats
const NO_MENTIONS = { parse: [] }

const PING = 1
const APPLICATION_COMMAND = 2
const PONG = 1
const CHANNEL_MESSAGE = 4
const DEFERRED_CHANNEL_MESSAGE = 5
const EPHEMERAL = 64

function reply (data) {
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
}

function message (content, ephemeral = false) {
  return reply({ type: CHANNEL_MESSAGE, data: { content, allowed_mentions: NO_MENTIONS, ...(ephemeral ? { flags: EPHEMERAL } : {}) } })
}

export const HELP_TEXT = [
  '**Orbhoarder bot**',
  '- `/price item:<name>`: poe.ninja price for an item. Add `game:PoE2` for Path of Exile 2.',
  '- `/download`: where to get Orbhoarder, and the newest version.',
  '- `/help`: this list.',
  'Prices are poe.ninja averages for the current league, not live trade listings.'
].join('\n')

function option (data, name) {
  const o = (data && Array.isArray(data.options) ? data.options : []).find(x => x && x.name === name)
  return o ? o.value : undefined
}

async function editOriginal (env, token, content, doFetch) {
  const res = await doFetch(`${API}/webhooks/${env.DISCORD_CLIENT_ID}/${token}/messages/@original`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (https://github.com/Deathloom/awakened-poe-trade, 1)' },
    body: JSON.stringify({ content: content.slice(0, 1900), allowed_mentions: NO_MENTIONS }),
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
  try { status = await editOriginal(env, token, text, doFetch) } catch (e) { detail += `, reply error ${String(e && e.name)}` }
  if (status < 200 || status >= 300) outcome = 'reply-failed'
  await logRun(env, 'price', game, outcome, `${detail}, reply ${status}, ${Date.now() - started} ms`, nowSeconds)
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
  if (i.type !== APPLICATION_COMMAND) return new Response('Not handled', { status: 400 })
  // only in Gerhard's server (the bot isn't public, this is a second lock)
  if (env.DISCORD_GUILD_ID && i.guild_id !== env.DISCORD_GUILD_ID) {
    return message('This bot only works in the Orbhoarder server.', true)
  }

  const name = i.data && i.data.name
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
