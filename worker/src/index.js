// Orbhoarder login service (Cloudflare Worker "orbhoarder-login").
//
// Friends sign in to Orbhoarder's build sharing and trade board with Discord. Access is a
// role in the group's Discord server. The Worker keeps the only GitHub key for the private
// builds repo, so no friend's PC holds one.
//
// It speaks the small part of GitHub's API that Path of Building's SyncServer.lua uses, so
// the PoB forks need no change: Orbhoarder starts SyncServer.lua with --test-base <this URL>,
// which sends the device sign-in and every API call here instead of to GitHub.
//   POST /login/device/code              device sign-in start (like github.com)
//   GET  /device?code=XXXX-XXXX          page the browser opens: "Continue with Discord"
//   GET  /callback                       Discord sends the browser back here
//   POST /login/oauth/access_token       poll / renew (answers like github.com)
//   GET  /user, /orgs/<owner>/repos, /repos/<owner>/<repo>/...   the API part
// Writes are checked here: a player only writes their own folder and only closes their own
// listings. Settings: wrangler.toml [vars]; secrets: see worker/README.md.

import {
  ACCESS_SECONDS, REFRESH_SECONDS, DEVICE_SECONDS, randomCode, randomUserCode, validUserCode, secretOk,
  signToken, verifyToken, seal, unseal, folderFor, hasRole, writablePath, addAuthor, readAuthor, mapPost,
  issueQuery, escapeHtml, parseForm, folderMap, reservedFolder, validFolder
} from './lib.js'
import { accountId, oldEnough, blockedSet, rateLimiter, validAccount, limits } from './v2/ids.js'
import { v2api, ApiError } from './v2/api.js'
import { handleInteraction } from './discord/bot.js'
import { safeName } from './v2/milestones.js'

const DISCORD = 'https://discord.com/api/v10'
const GITHUB = 'https://api.github.com'
const MAX_BODY = 4 * 1024 * 1024

const now = () => Math.floor(Date.now() / 1000)

function json (data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
}

function page (title, text, status = 200, extraHeaders = {}) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${escapeHtml(title)}</title><style>body{font-family:system-ui,sans-serif;background:#111827;color:#e5e7eb;max-width:34rem;margin:4rem auto;padding:0 1rem;line-height:1.5}
a.btn{display:inline-block;background:#5865f2;color:#fff;padding:.6rem 1.2rem;border-radius:.4rem;text-decoration:none;font-weight:600}code{font-size:1.4rem;letter-spacing:.15rem}</style></head>
<body><h1>${escapeHtml(title)}</h1>${text}</body></html>`
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      ...extraHeaders
    }
  })
}

async function sha (text) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function cookie (request, name) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
  return null
}

function setupProblem (env) {
  if (!secretOk(env.ORB_SESSION_SECRET)) return 'ORB_SESSION_SECRET'
  if (!env.DISCORD_CLIENT_SECRET) return 'DISCORD_CLIENT_SECRET'
  // only the old GitHub-backed sharing (LEGACY_GITHUB on) uses the builds token
  if (!legacyOff(env) && !env.BUILDS_GITHUB_TOKEN) return 'BUILDS_GITHUB_TOKEN'
  if (!env.DISCORD_CLIENT_ID || !env.DISCORD_GUILD_ID || !env.DISCORD_ROLE_ID) return 'Discord IDs in wrangler.toml'
  return null
}

async function readBody (request) {
  const len = Number(request.headers.get('content-length') || 0)
  if (len > MAX_BODY) throw new HttpError(413, 'Too big')
  const text = await request.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'Too big')
  return text
}

class HttpError extends Error {
  constructor (status, message) { super(message); this.status = status }
}

// ---- device store (one Durable Object) -------------------------------------
function store (env) {
  const stub = env.DEVICES.get(env.DEVICES.idFromName('devices'))
  return async (op, data) => {
    const res = await stub.fetch('https://devices/' + op, { method: 'POST', body: JSON.stringify(data ?? {}) })
    return await res.json()
  }
}

export class DeviceStore {
  constructor (state) { this.storage = state.storage }

  async fetch (request) {
    const op = new URL(request.url).pathname.slice(1)
    const d = await request.json()
    const t = now()
    if (op === 'create') {
      const keys = await this.storage.list({ prefix: 'd:' })
      let pending = 0
      let fromIp = 0
      for (const [k, v] of keys) {
        if (v.exp <= t) { await this.storage.delete(k); await this.storage.delete('u:' + v.uc) } else if (v.status === 'pending') {
          pending++
          if (d.ip && v.ip === d.ip) fromIp++
        }
      }
      // a few sign-ins at a time per address, so nobody can fill the list and lock the group out
      if (fromIp >= 5 || pending >= 2000) return json({ ok: false })
      await this.storage.put('d:' + d.deviceCode, { uc: d.userCode, ip: d.ip, exp: t + DEVICE_SECONDS, status: 'pending', v: d.v === 2 ? 2 : 1 })
      await this.storage.put('u:' + d.userCode, d.deviceCode)
      return json({ ok: true })
    }
    if (op === 'lookup') {
      const dc = await this.storage.get('u:' + d.userCode)
      const v = dc && await this.storage.get('d:' + dc)
      return json({ ok: Boolean(v && v.exp > t && v.status === 'pending'), v: v?.v ?? 1 })
    }
    if (op === 'finish') {
      const dc = await this.storage.get('u:' + d.userCode)
      const v = dc && await this.storage.get('d:' + dc)
      if (!v || v.exp <= t || v.status !== 'pending' || (v.v ?? 1) !== (d.v ?? 1)) return json({ ok: false })
      await this.storage.put('d:' + dc, { ...v, status: d.status, result: d.result })
      return json({ ok: true })
    }
    if (op === 'take') {
      const key = 'd:' + d.deviceCode
      const v = await this.storage.get(key)
      if (!v || v.exp <= t) return json({ status: 'expired' })
      if ((v.v ?? 1) !== (d.v ?? 1)) return json({ status: 'expired' })
      if (v.status === 'pending') return json({ status: 'pending' })
      // kept a minute after the first answer, in case that answer got lost on the way
      if (v.takenAt && t - v.takenAt > 60) return json({ status: 'expired' })
      if (!v.takenAt) await this.storage.put(key, { ...v, takenAt: t, exp: Math.min(v.exp, t + 61) })
      await this.storage.delete('u:' + v.uc)
      return json({ status: v.status, result: v.result })
    }
    // Builds folders handed out by Discord username: first Discord account to sign in with a
    // name keeps it, so someone renamed later can't take over another player's folder
    if (op === 'claim') {
      const key = 'f:' + String(d.folder).toLowerCase()
      const cur = await this.storage.get(key)
      if (cur) return json({ sub: cur })
      if (d.sub) await this.storage.put(key, d.sub)
      return json({ sub: d.sub ?? null })
    }
    return json({ ok: false }, 404)
  }
}

// ---- Discord ---------------------------------------------------------------
async function discordToken (env, fields) {
  const res = await fetch(DISCORD + '/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, ...fields })
  })
  if (res.status >= 500 || res.status === 429) throw new HttpError(503, 'Discord is busy, try again in a minute')
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.access_token) return null
  return data
}

// The member object in the group's server, or null when not a member
async function discordMember (env, accessToken) {
  const res = await fetch(`${DISCORD}/users/@me/guilds/${env.DISCORD_GUILD_ID}/member`, {
    headers: { Authorization: 'Bearer ' + accessToken }
  })
  if (res.status >= 500 || res.status === 429) throw new HttpError(503, 'Discord is busy, try again in a minute')
  if (!res.ok) return null
  return await res.json().catch(() => null)
}

// Our access + refresh tokens, answered like GitHub's token endpoint
// who.v: when the role was last checked with Discord (carried over unchanged by a renewal
// that couldn't check it)
async function issueTokens (env, who, discordRefresh, accessSeconds = ACCESS_SECONDS) {
  const t = now()
  const access = await signToken(env.ORB_SESSION_SECRET, { t: 'a', sub: who.sub, folder: who.folder, exp: t + accessSeconds })
  const refresh = await signToken(env.ORB_SESSION_SECRET, {
    t: 'r', sub: who.sub, f: who.folder, v: who.v ?? t, exp: t + REFRESH_SECONDS, d: await seal(env.ORB_SESSION_SECRET, discordRefresh)
  })
  return {
    access_token: access,
    token_type: 'bearer',
    expires_in: accessSeconds,
    refresh_token: refresh,
    refresh_token_expires_in: REFRESH_SECONDS
  }
}

const NOT_IN_GROUP = "Your Discord account doesn't have the group's role in its Discord server yet. Ask the group owner for it, then sign in again."

// null when this Discord account may use the folder, else why not. A folder that came from
// FOLDER_MAP is the group owner's choice. A username folder that already exists in the repo
// (a friend's from GitHub sign-in) needs a FOLDER_MAP entry, so nobody takes over someone
// else's builds by having the same name.
async function folderProblem (env, member, folder) {
  const id = member.user.id
  if (folderMap(env.FOLDER_MAP)[id] === folder) return null
  const taken = `The builds folder "${folder}" already belongs to someone else. Ask the group owner to give you a folder.`
  if (reservedFolder(folder, env.FOLDER_MAP)) return taken
  const claims = store(env)
  const cur = await claims('claim', { folder })
  if (cur.sub === id) return null
  if (cur.sub) return taken
  const lower = folder.toLowerCase()
  const branch = encodeURIComponent(env.GITHUB_BRANCH || 'main')
  // a GitHub account with access to the repo under that name (it posts on the board as itself)
  const collab = await gh(env, 'GET', `/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/collaborators?per_page=100`)
  if (collab.status >= 500 || collab.status === 429) throw new HttpError(503, 'GitHub is busy, try again in a minute')
  if (collab.ok) {
    const people = await collab.json().catch(() => [])
    if (Array.isArray(people) && people.some(p => String(p?.login).toLowerCase() === lower)) return taken
  }
  for (const dir of ['', 'poe1', 'poe2']) {
    const res = await gh(env, 'GET', `/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${dir}?ref=${branch}`)
    if (res.status === 404) continue
    if (!res.ok) throw new HttpError(503, 'GitHub is busy, try again in a minute')
    const list = await res.json().catch(() => [])
    if (Array.isArray(list) && list.some(e => e?.type === 'dir' && String(e.name).toLowerCase() === lower)) return taken
  }
  const won = await claims('claim', { folder, sub: id })
  return won.sub === id ? null : taken
}

// ---- sign-in routes ----------------------------------------------------------
// First four groups of an IPv6 address (its /64)
function ipv6Prefix (ip) {
  const [head, tail = ''] = ip.split('::')
  const h = head ? head.split(':') : []
  const t = tail ? tail.split(':') : []
  const groups = ip.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h
  return groups.slice(0, 4).map(g => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':') + '::/64'
}
// The caller's address, hashed (only used to cap pending sign-ins per address for 15 minutes)
async function ipKey (request, env) {
  let ip = request.headers.get('cf-connecting-ip') ?? ''
  if (!ip) return ''
  // IPv6: one home or server gets a whole /64, so count the /64
  if (ip.includes(':')) ip = ipv6Prefix(ip)
  // keyed with the service secret, so the stored value can't be turned back into the address
  return (await sha('orb-ip:' + env.ORB_SESSION_SECRET + ':' + ip)).slice(0, 24)
}
async function deviceCode (request, env, v = 1) {
  const deviceCode = randomCode()
  const userCode = randomUserCode()
  const ip = await ipKey(request, env)
  const r = await store(env)('create', { deviceCode, userCode, ip, v })
  if (!r.ok) return json({ error: 'slow_down', error_description: 'Too many sign-ins at once. Try again in a few minutes.' })
  const verify = new URL('/device?code=' + userCode, request.url).toString()
  return json({ device_code: deviceCode, user_code: userCode, verification_uri: verify, verification_uri_complete: verify, expires_in: DEVICE_SECONDS, interval: 5 })
}

async function devicePage (request, env) {
  const code = new URL(request.url).searchParams.get('code') ?? ''
  const found = validUserCode(code) ? await store(env)('lookup', { userCode: code }) : { ok: false }
  if (!found.ok) {
    return page('Sign-in code expired', '<p>This sign-in link has expired or was already used. Start the sign-in again in Orbhoarder.</p>', 404)
  }
  // The Discord answer must come back to this browser: a nonce in a cookie, its hash in the
  // state, so a sign-in link someone else started can't take your Discord account
  const nonce = randomCode()
  const v2 = found.v === 2
  const state = await signToken(env.ORB_SESSION_SECRET, { t: 's', uc: code, n: await sha('orb-nonce:' + nonce), exp: now() + DEVICE_SECONDS, v: v2 ? 2 : 1 })
  // the server membership is read for the old sign-in and for the 'role' and 'member' gates
  const roleGate = !v2 || gate(env) !== 'open'
  const auth = new URL('https://discord.com/oauth2/authorize')
  auth.searchParams.set('client_id', env.DISCORD_CLIENT_ID)
  auth.searchParams.set('response_type', 'code')
  auth.searchParams.set('redirect_uri', new URL('/callback', request.url).toString())
  auth.searchParams.set('scope', roleGate ? 'identify guilds.members.read' : 'identify')
  auth.searchParams.set('state', state)
  auth.searchParams.set('prompt', 'consent')
  return page('Sign in to Orbhoarder',
    `<p>Orbhoarder on your PC asked to sign in with the code</p><p><code>${escapeHtml(code)}</code></p>` +
    (v2
      ? '<p>Only continue if Orbhoarder showed you this code just now. Orbhoarder only uses your Discord account to know it is you: it keeps no Discord name or ID, only a one-way code made from it.</p>'
      : '<p>Only continue if Orbhoarder showed you this code just now. Discord will ask you to share your username and your membership of the group\'s server.</p>') +
    `<p><a class="btn" href="${escapeHtml(auth.toString())}">Continue with Discord</a></p>`, 200,
    { 'Set-Cookie': `orb_dev=${nonce}; Path=/callback; Max-Age=${DEVICE_SECONDS}; HttpOnly; Secure; SameSite=Lax` })
}

async function callback (request, env) {
  const url = new URL(request.url)
  const st = await verifyToken(env.ORB_SESSION_SECRET, url.searchParams.get('state'), 's', now())
  if (!st || !validUserCode(st.uc)) return page('Sign-in failed', '<p>This sign-in link is too old. Start the sign-in again in Orbhoarder.</p>', 400)
  const nonce = cookie(request, 'orb_dev')
  if (!nonce || typeof st.n !== 'string' || await sha('orb-nonce:' + nonce) !== st.n) {
    return page('Sign-in failed', '<p>This sign-in wasn\'t started in this browser. Open the link Orbhoarder shows you, in this browser, and continue from there.</p>', 400)
  }
  const v2 = st.v === 2
  const finish = (status, result) => store(env)('finish', { userCode: st.uc, status, result, v: v2 ? 2 : 1 })
  if (url.searchParams.get('error') || !url.searchParams.get('code')) {
    await finish('denied')
    return page('Sign-in cancelled', '<p>Nothing was shared. You can close this tab.</p>')
  }
  const tok = await discordToken(env, {
    grant_type: 'authorization_code',
    code: url.searchParams.get('code'),
    redirect_uri: new URL('/callback', request.url).toString()
  })
  if (!tok) return page('Sign-in failed', '<p>Discord didn\'t accept the sign-in. Start it again in Orbhoarder.</p>', 400)
  if (v2) return await callbackV2(env, tok, finish)
  if (legacyOff(env)) return page('Update Orbhoarder', '<p>This version of Orbhoarder is too old for build sharing. Update Orbhoarder and sign in again.</p>', 410)
  const member = await discordMember(env, tok.access_token)
  if (!member || !hasRole(member, env.DISCORD_ROLE_ID)) {
    await finish('norole')
    return page('No access yet', `<p>${escapeHtml(NOT_IN_GROUP)}</p>`, 403)
  }
  const folder = folderFor(member, env.FOLDER_MAP)
  if (!folder) {
    await finish('error', { message: 'Your Discord username can\'t be used as a folder name. Ask the group owner to add you to FOLDER_MAP.' })
    return page('Sign-in failed', '<p>Your Discord username can\'t be used as a builds folder name. Ask the group owner to set one for you.</p>', 400)
  }
  const problem = await folderProblem(env, member, folder)
  if (problem) {
    await finish('error', { message: problem })
    return page('Sign-in failed', `<p>${escapeHtml(problem)}</p>`, 409)
  }
  const tokens = await issueTokens(env, { sub: member.user.id, folder }, tok.refresh_token)
  const ok = await finish('approved', tokens)
  if (!ok.ok) return page('Sign-in code expired', '<p>Start the sign-in again in Orbhoarder.</p>', 400)
  return page('Signed in', `<p>Signed in as <b>${escapeHtml(folder)}</b>. Go back to Orbhoarder; it finishes by itself. You can close this tab.</p>`)
}

async function tokenEndpoint (request, env) {
  const f = parseForm(await readBody(request))
  if (f.grant_type === 'urn:ietf:params:oauth:grant-type:device_code') {
    if (typeof f.device_code !== 'string' || f.device_code.length > 100) return json({ error: 'expired_token' })
    const r = await store(env)('take', { deviceCode: f.device_code })
    if (r.status === 'pending') return json({ error: 'authorization_pending' })
    if (r.status === 'approved') return json(r.result)
    if (r.status === 'denied') return json({ error: 'access_denied' })
    if (r.status === 'norole') return json({ error: 'not_in_group', error_description: NOT_IN_GROUP })
    if (r.status === 'error') return json({ error: 'sign_in_failed', error_description: r.result?.message ?? 'Sign-in failed' })
    return json({ error: 'expired_token' })
  }
  if (f.grant_type === 'refresh_token') {
    const rt = await verifyToken(env.ORB_SESSION_SECRET, f.refresh_token, 'r', now())
    const discordRefresh = rt && await unseal(env.ORB_SESSION_SECRET, rt.d)
    if (!discordRefresh) return json({ error: 'bad_refresh_token', error_description: 'Your Discord sign-in has run out. Sign in again.' })
    const tok = await discordToken(env, { grant_type: 'refresh_token', refresh_token: discordRefresh })
    if (!tok) return json({ error: 'bad_refresh_token', error_description: 'Your Discord sign-in has run out. Sign in again.' })
    // Discord has now replaced the old refresh token, so a busy Discord must not lose the new one
    let member
    for (let i = 0; ; i++) {
      try { member = await discordMember(env, tok.access_token); break } catch (e) {
        if (!(e instanceof HttpError) || e.status !== 503) throw e
        if (i >= 1) {
          // only if the role was checked within the last 8 hours; check again in 10 minutes
          if (!validFolder(rt.f) || typeof rt.v !== 'number' || now() - rt.v > ACCESS_SECONDS) throw e
          return json(await issueTokens(env, { sub: rt.sub, folder: rt.f, v: rt.v }, tok.refresh_token, 600))
        }
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
    }
    if (!member || member.user?.id !== rt.sub || !hasRole(member, env.DISCORD_ROLE_ID)) {
      return json({ error: 'not_in_group', error_description: NOT_IN_GROUP })
    }
    const folder = folderFor(member, env.FOLDER_MAP)
    if (!folder) return json({ error: 'sign_in_failed', error_description: 'No builds folder name for this Discord account.' })
    const problem = await folderProblem(env, member, folder)
    if (problem) return json({ error: 'sign_in_failed', error_description: problem })
    return json(await issueTokens(env, { sub: rt.sub, folder }, tok.refresh_token))
  }
  return json({ error: 'unsupported_grant_type' })
}


// ---- private sync (v2) sign-in ------------------------------------------------
// Who may sign in: 'role' = only members with the group's role (as before), 'member' = anyone in
// the Orbhoarder Discord server, no role needed (1 Jan 2027, Gerhard's pick), 'open' = anyone with
// a Discord account. All three still need an old enough account that isn't blocked. The Discord
// id is used once to make the opaque account id and is then dropped: it is not stored, logged or
// put in any token. 'member' and 'role' are checked again at every refresh, so leaving the server
// ends access within a day.
function gate (env) {
  return env.ACCESS_GATE === 'open' ? 'open' : env.ACCESS_GATE === 'member' ? 'member' : 'role'
}
const NOT_MEMBER = 'Build sharing is for members of the Orbhoarder Discord server. Join the server, then sign in again.'
function legacyOff (env) {
  return env.LEGACY_GITHUB === 'off'
}
const NOT_ALLOWED_V2 = 'This Discord account can\'t use Orbhoarder\'s build sharing. If you think that is wrong, ask in the Orbhoarder Discord.'
const TOO_NEW = 'Your Discord account is too new to use build sharing yet. Try again in a few days.'

async function discordUser (env, accessToken) {
  const res = await fetch(`${DISCORD}/users/@me`, { headers: { Authorization: 'Bearer ' + accessToken } })
  if (res.status >= 500 || res.status === 429) throw new HttpError(503, 'Discord is busy, try again in a minute')
  if (!res.ok) return null
  const u = await res.json().catch(() => null)
  return typeof u?.id === 'string' ? u : null
}

// 30 Dec 2026: the name the app offers as "Post as" for milestone posts (still editable): the
// Discord display name, else the username, kept to what a post may show. Only the app that
// signed in gets it, in the token answer; the service doesn't store it (it waits in the
// device store with the tokens only until the app collects them, a minute at most after that).
export function discordPostName (user) {
  return safeName(user?.global_name) ?? safeName(user?.username) ?? undefined
}

// { account } when this Discord sign-in may use private sync, else { status, message }
async function admitV2 (env, accessToken) {
  let discordId, user
  if (gate(env) === 'role') {
    const member = await discordMember(env, accessToken)
    if (!member || !hasRole(member, env.DISCORD_ROLE_ID)) return { status: 'norole', message: NOT_IN_GROUP }
    user = member.user
    discordId = user?.id
  } else if (gate(env) === 'member') {
    const member = await discordMember(env, accessToken)
    if (!member) return { status: 'norole', message: NOT_MEMBER }
    user = member.user
    discordId = user?.id
  } else {
    user = await discordUser(env, accessToken)
    discordId = user?.id ?? null
  }
  if (!discordId) return { status: 'error', message: 'Discord didn\'t say who you are. Sign in again.' }
  if (!oldEnough(discordId, env.MIN_DISCORD_ACCOUNT_DAYS, Date.now())) return { status: 'error', message: TOO_NEW }
  const account = await accountId(env.ORB_ACCOUNT_SECRET, discordId)
  if (blockedSet(env.BLOCKED_ACCOUNTS).has(account)) return { status: 'error', message: NOT_ALLOWED_V2 }
  return { account, name: discordPostName(user) }
}

async function issueTokensV2 (env, account, discordRefresh, accessSeconds = ACCESS_SECONDS) {
  const t = now()
  return {
    access_token: await signToken(env.ORB_SESSION_SECRET, { t: 'a2', sub: account, exp: t + accessSeconds }),
    token_type: 'bearer',
    expires_in: accessSeconds,
    refresh_token: await signToken(env.ORB_SESSION_SECRET, { t: 'r2', sub: account, v: t, exp: t + REFRESH_SECONDS, d: await seal(env.ORB_SESSION_SECRET, discordRefresh) }),
    refresh_token_expires_in: REFRESH_SECONDS
  }
}

async function callbackV2 (env, tok, finish) {
  const who = await admitV2(env, tok.access_token)
  if (!who.account) {
    await finish(who.status === 'norole' ? 'norole' : 'error', { message: who.message })
    return page('No access', `<p>${escapeHtml(who.message)}</p>`, 403)
  }
  const ok = await finish('approved', { ...(await issueTokensV2(env, who.account, tok.refresh_token)), ...(who.name ? { discord_name: who.name } : {}) })
  if (!ok.ok) return page('Sign-in code expired', '<p>Start the sign-in again in Orbhoarder.</p>', 400)
  return page('Signed in', '<p>Signed in. Go back to Orbhoarder; it finishes by itself. You can close this tab.</p>')
}

async function tokenEndpointV2 (request, env) {
  const f = parseForm(await readBody(request))
  if (f.grant_type === 'urn:ietf:params:oauth:grant-type:device_code') {
    if (typeof f.device_code !== 'string' || f.device_code.length > 100) return json({ error: 'expired_token' })
    const r = await store(env)('take', { deviceCode: f.device_code, v: 2 })
    if (r.status === 'pending') return json({ error: 'authorization_pending' })
    if (r.status === 'approved') return json(r.result)
    if (r.status === 'denied') return json({ error: 'access_denied' })
    // the v2 sign-in keeps why (no role, or not in the server) with the result
    if (r.status === 'norole') return json({ error: 'not_in_group', error_description: typeof r.result?.message === 'string' ? r.result.message : NOT_IN_GROUP })
    if (r.status === 'error') return json({ error: 'sign_in_failed', error_description: r.result?.message ?? 'Sign-in failed' })
    return json({ error: 'expired_token' })
  }
  if (f.grant_type === 'refresh_token') {
    const rt = await verifyToken(env.ORB_SESSION_SECRET, f.refresh_token, 'r2', now())
    const discordRefresh = rt && await unseal(env.ORB_SESSION_SECRET, rt.d)
    const runOut = { error: 'bad_refresh_token', error_description: 'Your Discord sign-in has run out. Sign in again.' }
    if (!discordRefresh || !validAccount(rt.sub)) return json(runOut)
    const tok = await discordToken(env, { grant_type: 'refresh_token', refresh_token: discordRefresh })
    if (!tok) return json(runOut)
    let who
    try {
      who = await admitV2(env, tok.access_token)
    } catch (e) {
      // Discord busy after it already replaced the refresh token: a short sign-in if the last
      // check is recent, so the new refresh token isn't lost
      if (!(e instanceof HttpError) || e.status !== 503 || typeof rt.v !== 'number' || now() - rt.v > ACCESS_SECONDS) throw e
      if (blockedSet(env.BLOCKED_ACCOUNTS).has(rt.sub)) return json({ error: 'sign_in_failed', error_description: NOT_ALLOWED_V2 })
      return json({ ...(await issueTokensV2(env, rt.sub, tok.refresh_token, 600)), refresh_token: await signToken(env.ORB_SESSION_SECRET, { t: 'r2', sub: rt.sub, v: rt.v, exp: now() + REFRESH_SECONDS, d: await seal(env.ORB_SESSION_SECRET, tok.refresh_token) }) })
    }
    if (!who.account) return json({ error: who.status === 'norole' ? 'not_in_group' : 'sign_in_failed', error_description: who.message })
    if (who.account !== rt.sub) return json(runOut)
    return json({ ...(await issueTokensV2(env, who.account, tok.refresh_token)), ...(who.name ? { discord_name: who.name } : {}) })
  }
  return json({ error: 'unsupported_grant_type' })
}

const callsPerMinute = rateLimiter()

function v2Problem (env) {
  if (!secretOk(env.ORB_SESSION_SECRET)) return 'ORB_SESSION_SECRET'
  if (!secretOk(env.ORB_ACCOUNT_SECRET)) return 'ORB_ACCOUNT_SECRET'
  if (!env.DISCORD_CLIENT_SECRET || !env.DISCORD_CLIENT_ID) return 'Discord application'
  if (gate(env) === 'role' && (!env.DISCORD_GUILD_ID || !env.DISCORD_ROLE_ID)) return 'Discord IDs in wrangler.toml'
  if (gate(env) === 'member' && !env.DISCORD_GUILD_ID) return 'Discord IDs in wrangler.toml'
  if (!env.DB) return 'D1 database'
  return null
}

async function routeV2 (request, env, p) {
  const missing = v2Problem(env)
  if (p === '/v2/info' && request.method === 'GET') {
    const L = limits(env)
    return json({ version: 2, ready: !missing, gate: gate(env), limits: { fileBytes: L.fileBytes, accountBytes: L.accountBytes, files: L.accountObjects } })
  }
  if (missing) return json({ error: 'server_error', error_description: 'Private sync is not set up yet', message: 'Private sync is not set up yet' }, 503)
  if (p === '/v2/login/device/code' && request.method === 'POST') return await deviceCode(request, env, 2)
  if (p === '/v2/login/oauth/access_token' && request.method === 'POST') return await tokenEndpointV2(request, env)
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  const who = await verifyToken(env.ORB_SESSION_SECRET, token, 'a2', now())
  if (!who || !validAccount(who.sub)) return json({ message: 'Bad credentials (sign in again)' }, 401)
  if (blockedSet(env.BLOCKED_ACCOUNTS).has(who.sub)) return json({ message: NOT_ALLOWED_V2 }, 403)
  if (!callsPerMinute(who.sub, limits(env).callsPerMinute, Date.now())) return json({ message: 'Too many requests, slow down' }, 429)
  try {
    return await v2api(request, env, who.sub, Date.now())
  } catch (e) {
    if (e instanceof ApiError) return json({ message: e.message }, e.status)
    throw e
  }
}

// ---- GitHub part (v1, older Orbhoarder versions) ----------------------------
let serviceLogin = null
async function getServiceLogin (env) {
  if (serviceLogin) return serviceLogin
  const res = await gh(env, 'GET', '/user')
  if (res.ok) serviceLogin = (await res.json()).login ?? null
  return serviceLogin
}

async function gh (env, method, path, { accept, body } = {}) {
  const headers = {
    Authorization: 'Bearer ' + env.BUILDS_GITHUB_TOKEN,
    Accept: accept || 'application/vnd.github+json',
    'User-Agent': 'orbhoarder-login',
    'X-GitHub-Api-Version': '2022-11-28'
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return await fetch(GITHUB + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
}

// Pass GitHub's answer on as it is (status, type, body)
function pass (res) {
  return new Response(res.body, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('content-type') ?? 'application/json', 'Cache-Control': 'no-store' }
  })
}

async function passMapped (env, res) {
  if (!res.ok) return pass(res)
  const data = await res.json()
  const login = await getServiceLogin(env)
  return json(Array.isArray(data) ? data.map(p => mapPost(p, login)) : mapPost(data, login), res.status)
}

async function jsonBody (request) {
  try {
    const v = JSON.parse(await readBody(request))
    if (v && typeof v === 'object' && !Array.isArray(v)) return v
  } catch (e) {
    if (e instanceof HttpError) throw e
  }
  throw new HttpError(400, 'Bad JSON body')
}

async function api (request, env, who) {
  const url = new URL(request.url)
  const m = request.method
  const owner = env.GITHUB_OWNER
  const repo = env.GITHUB_REPO
  const branch = env.GITHUB_BRANCH || 'main'
  if (url.pathname === '/user' && m === 'GET') return json({ login: who.folder, name: who.folder, type: 'User' })

  const orgs = /^\/orgs\/([^/]+)\/repos$/.exec(url.pathname)
  if (orgs && m === 'GET') {
    if (orgs[1].toLowerCase() !== owner.toLowerCase() || (Number(url.searchParams.get('page')) || 1) > 1) return json([])
    return json([{ name: repo, full_name: `${owner}/${repo}`, private: true }])
  }

  const r = /^\/repos\/([^/]+)\/([^/]+)(\/.*)?$/.exec(url.pathname)
  if (!r || r[1].toLowerCase() !== owner.toLowerCase() || r[2].toLowerCase() !== repo.toLowerCase()) {
    return json({ message: 'Not Found' }, 404)
  }
  const base = `/repos/${owner}/${repo}`
  const rest = r[3] ?? ''
  let mm

  if (rest === '' && m === 'GET') return pass(await gh(env, 'GET', base))

  if ((mm = /^\/git\/trees\/([A-Za-z0-9_.\-/%]+)$/.exec(rest)) && m === 'GET') {
    return pass(await gh(env, 'GET', `${base}/git/trees/${mm[1]}${url.searchParams.get('recursive') ? '?recursive=1' : ''}`))
  }
  if ((mm = /^\/git\/blobs\/([0-9a-f]{40,64})$/.exec(rest)) && m === 'GET') {
    return pass(await gh(env, 'GET', `${base}/git/blobs/${mm[1]}`, { accept: request.headers.get('accept') ?? undefined }))
  }

  if ((mm = /^\/contents\/(.+)$/.exec(rest)) && (m === 'PUT' || m === 'DELETE')) {
    const target = writablePath(mm[1], who.folder)
    if (!target) {
      return json({ message: `Only your own folder (${who.folder}) can be uploaded. Set your folder to ${who.folder} in Build sharing.` }, 403)
    }
    const b = await jsonBody(request)
    if (b.branch !== undefined && b.branch !== branch) return json({ message: 'Wrong branch' }, 403)
    const out = {
      message: String(b.message ?? 'PoB sync').slice(0, 200) + ` (${who.folder}, Discord)`,
      branch
    }
    if (typeof b.sha === 'string' && /^[0-9a-f]{40,64}$/.test(b.sha)) out.sha = b.sha
    if (m === 'PUT') {
      if (typeof b.content !== 'string') return json({ message: 'content missing' }, 400)
      out.content = b.content
    } else if (!out.sha) {
      return json({ message: 'sha missing' }, 400)
    }
    return pass(await gh(env, m, `${base}/contents/${target}`, { body: out }))
  }

  if (rest === '/issues') {
    if (m === 'GET') return await passMapped(env, await gh(env, 'GET', `${base}/issues${issueQuery(url.search)}`))
    if (m === 'POST') {
      const b = await jsonBody(request)
      if (typeof b.title !== 'string' || !b.title.trim()) return json({ message: 'title missing' }, 422)
      const labels = Array.isArray(b.labels) ? b.labels.filter(l => l === 'auto-report') : []
      const res = await gh(env, 'POST', `${base}/issues`, {
        body: { title: b.title.slice(0, 256), body: addAuthor(String(b.body ?? '').slice(0, 60000), who.sub, who.folder), labels }
      })
      return await passMapped(env, res)
    }
  }

  if ((mm = /^\/issues\/(\d{1,9})$/.exec(rest))) {
    if (m === 'GET') return await passMapped(env, await gh(env, 'GET', `${base}/issues/${mm[1]}`))
    if (m === 'PATCH') {
      const b = await jsonBody(request)
      if (b.state !== 'closed') return json({ message: 'Only closing a listing is allowed' }, 403)
      const cur = await gh(env, 'GET', `${base}/issues/${mm[1]}`)
      if (!cur.ok) return pass(cur)
      const issue = await cur.json()
      const login = await getServiceLogin(env)
      const author = issue.user?.login?.toLowerCase() === login?.toLowerCase() ? readAuthor(issue.body) : null
      if (!author || author.sub !== who.sub) return json({ message: 'Only the poster can close this listing' }, 403)
      const reason = b.state_reason === 'not_planned' ? 'not_planned' : 'completed'
      return await passMapped(env, await gh(env, 'PATCH', `${base}/issues/${mm[1]}`, { body: { state: 'closed', state_reason: reason } }))
    }
  }

  if ((mm = /^\/issues\/(\d{1,9})\/comments$/.exec(rest))) {
    if (m === 'GET') return await passMapped(env, await gh(env, 'GET', `${base}/issues/${mm[1]}/comments${issueQuery(url.search)}`))
    if (m === 'POST') {
      const b = await jsonBody(request)
      return await passMapped(env, await gh(env, 'POST', `${base}/issues/${mm[1]}/comments`, {
        body: { body: addAuthor(String(b.body ?? '').slice(0, 60000), who.sub, who.folder) }
      }))
    }
  }

  return json({ message: 'Not Found' }, 404)
}

async function route (request, env, ctx) {
  const url = new URL(request.url)
  const p = url.pathname
  // Discord bot (slash commands); separate from sign-in, checked with Discord's signature
  if (p === '/discord/interactions' && request.method === 'POST') return await handleInteraction(request, env, ctx)
  if (p === '/' && request.method === 'GET') {
    return new Response('Orbhoarder login service\n', { headers: { 'Content-Type': 'text/plain' } })
  }
  if (p.startsWith('/v2/')) return await routeV2(request, env, p)
  const missing = setupProblem(env)
  if (missing) return json({ error: 'server_error', error_description: `Login service not set up yet (${missing})`, message: `Login service not set up yet (${missing})` }, 503)

  // /device and /callback serve both versions; the rest of v1 can be switched off
  if (legacyOff(env) && !(p === '/device' || p === '/callback')) {
    return json({ error: 'server_error', error_description: 'Update Orbhoarder to keep using build sharing', message: 'Update Orbhoarder to keep using build sharing' }, 410)
  }
  if (p === '/login/device/code' && request.method === 'POST') return await deviceCode(request, env)
  if (p === '/device' && request.method === 'GET') return await devicePage(request, env)
  if (p === '/callback' && request.method === 'GET') return await callback(request, env)
  if (p === '/login/oauth/access_token' && request.method === 'POST') return await tokenEndpoint(request, env)

  const auth = request.headers.get('authorization') ?? ''
  const token = /^Bearer (\S+)$/i.exec(auth)?.[1]
  const who = await verifyToken(env.ORB_SESSION_SECRET, token, 'a', now())
  if (!who) return json({ message: 'Bad credentials (sign in again)' }, 401)
  return await api(request, env, who)
}

export default {
  async fetch (request, env, ctx) {
    try {
      return await route(request, env, ctx)
    } catch (e) {
      if (e instanceof HttpError) return json({ message: e.message }, e.status)
      // the stack only: never the request, its headers or who made it
      console.log('error', e && e.stack)
      return json({ message: 'Login service error' }, 500)
    }
  }
}
