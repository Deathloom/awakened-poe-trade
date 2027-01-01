// Deathloom fork (30 Dec 2026, ideas B2, B7, B9, B12, B13, B14): scheduled posts in the
// Orbhoarder Discord server, run by .github/workflows/discord-posts.yml with the Actions secret
// DISCORD_BOT_TOKEN (the Worker keeps holding no bot token). Every post has allowed_mentions
// that ping nobody, except the test-build post, which pings the Testers role only.
//   node tools/discord-posts.mjs daily            → movers (daily), tip (Mondays), stats (1st of month), health
//   node tools/discord-posts.mjs bugs             → #bugs posts tagged "Send to GitHub" become GitHub issues
//   node tools/discord-posts.mjs testers <version> <checklist.md>  → test build post in #testers
//   node tools/discord-posts.mjs milestones       → opt-in milestones queue → #milestones, removals, /claim roles
// Pure parts are exported for tests/discord-posts.test.mjs. Needs Node 20+ (fetch).
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { milestoneLine, dropLine, MILESTONES, KEEP_DAYS } from '../worker/src/v2/milestones.js'

export const API = 'https://discord.com/api/v10'
export const NINJA = 'https://poe.ninja'
const GUILD = process.env.DISCORD_GUILD_ID || '1581442326834716684'
const REPO = 'Deathloom/awakened-poe-trade'
const UA = 'Orbhoarder-Discord-posts (+https://github.com/Deathloom/awakened-poe-trade)'
export const NO_PINGS = { parse: [] }

// ---------- pure parts ----------

const isNum = v => typeof v === 'number' && Number.isFinite(v)
const pct = n => `${n > 0 ? '+' : ''}${Math.round(n)}%`

// PoE1 dense overview blob → [{ name, value, change }] (change = poe.ninja's 7-day % from "graph")
export function poe1Movers (blob, minChaos = 20) {
  const out = []
  for (const m of String(blob).matchAll(/\{"name":[^{}]*\}/g)) {
    try {
      const it = JSON.parse(m[0])
      const g = Array.isArray(it.graph) ? it.graph.filter(isNum) : []
      if (typeof it.name === 'string' && isNum(it.chaos) && it.chaos >= minChaos && g.length) {
        out.push({ name: it.variant ? `${it.name} (${it.variant})` : it.name, value: it.chaos, change: g[g.length - 1] })
      }
    } catch {}
  }
  return out
}

// PoE2 lists (exchange and unique) → [{ name, value (divine), change }] from sparkline.totalChange
export function poe2Movers (lists, minDivine = 0.05) {
  const out = []
  for (const json of lists) {
    if (!json || typeof json !== 'object') continue
    const names = new Map((Array.isArray(json.items) ? json.items : []).map(i => [i && i.id, i && i.name]))
    for (const l of Array.isArray(json.lines) ? json.lines : []) {
      const name = typeof l?.name === 'string' ? (l.baseType ? `${l.name} (${l.baseType})` : l.name) : names.get(l?.id)
      const change = (l?.sparkline ?? l?.sparkLine)?.totalChange
      if (typeof name === 'string' && isNum(l.primaryValue) && l.primaryValue >= minDivine && isNum(change) && !l.corrupted) {
        out.push({ name, value: l.primaryValue, change })
      }
    }
  }
  return out
}

// the 5 biggest risers and fallers, one line each
export function moversText (game, league, rows, unit) {
  const seen = new Set()
  const uniq = rows.filter(r => !seen.has(r.name) && seen.add(r.name))
  const up = uniq.filter(r => r.change > 0).sort((a, b) => b.change - a.change).slice(0, 5)
  const down = uniq.filter(r => r.change < 0).sort((a, b) => a.change - b.change).slice(0, 5)
  if (!up.length && !down.length) return ''
  const v = n => n >= 100 ? Math.round(n).toLocaleString('en-US') : n >= 10 ? n.toFixed(1) : n.toFixed(2)
  const line = r => `- ${r.name}: ${pct(r.change)} · ${v(r.value)} ${unit}`
  return [`**${game} price movers in ${league}** (poe.ninja, change over 7 days)`,
    up.length ? '**Up**' : '', ...up.map(line), down.length ? '**Down**' : '', ...down.map(line)].filter(Boolean).join('\n')
}

// 30 Dec 2026 (Gerhard's watchers): the week's most played builds per game, from poe.ninja's
// build index (its public ladder summary: the top ten class and skill shares of the league).
// leagueBuilds[] = { leagueName, leagueUrl, total, hardcore, frozen, statistics: [{ class, skill?, percentage, trend }] }
export function metaLeague (index, league) {
  const list = Array.isArray(index?.leagueBuilds) ? index.leagueBuilds : []
  return list.find(l => l?.leagueName === league && !l.hardcore) ??
    list.find(l => l && !l.hardcore && !l.frozen && Array.isArray(l.statistics) && l.statistics.length) ?? null
}
export function metaBuildsText (game, lb, week, link) {
  const rows = (Array.isArray(lb?.statistics) ? lb.statistics : [])
    .filter(r => r && typeof r.class === 'string' && typeof r.percentage === 'number')
    .slice(0, 10)
  if (!rows.length) return ''
  const clean = t => String(t).replace(/[*_~`|<>@#\\]/g, '').slice(0, 60)
  const arrow = t => t > 0 ? ' ↑' : t < 0 ? ' ↓' : ''
  const total = typeof lb.total === 'number' ? ` of ${lb.total.toLocaleString('en-US')} characters` : ''
  return [`**${game} most played builds in ${clean(lb.leagueName)}, week ${week}** (poe.ninja${total})`,
    ...rows.map((r, i) => `${i + 1}. ${clean(r.class)}${r.skill ? ` · ${clean(r.skill)}` : ''}: ${r.percentage.toFixed(1)}%${arrow(r.trend)}`),
    `More on [poe.ninja builds](<${link}>). ↑ and ↓: share going up or down.`].join('\n')
}

// 30 Dec 2026 (Gerhard's pick in place of off-meta builds): the week's #build-showcase posts
// with the most 🔥 on their first message, top 5, at least one 🔥. Only posts whose author
// added the "Pick me" tag (1 Jan 2027: featuring a member's post is their own choice). threads: [{ id, name,
// created (ms), fire }]. Thread mentions link the post and ping nobody.
export const FIRE = '🔥'
export const PICK_ME = 'Pick me'
export function snowflakeMs (id) { return Number((BigInt(id) >> 22n) + 1420070400000n) }
export function showcasePicksText (threads, week, sinceMs, max = 5) {
  const clean = t => String(t).replace(/[*_~`|<>@#\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const picks = threads
    .filter(t => t && /^\d{5,25}$/.test(String(t.id)) && t.created >= sinceMs && t.fire >= 1)
    .sort((a, b) => b.fire - a.fire || a.created - b.created)
    .slice(0, max)
  if (!picks.length) return ''
  return [`**Showcase picks, week ${week}:** the #build-showcase posts tagged "${PICK_ME}" with the most ${FIRE} this week`,
    ...picks.map((t, i) => `${i + 1}. <#${t.id}> ${clean(t.name)}: ${t.fire} ${FIRE}`),
    `React ${FIRE} in #build-showcase to pick next week's. To take part, add the "${PICK_ME}" tag to your post.`].join('\n')
}

// tip of the week from the app's guides text: alternates games by ISO week, steps through the tips
export function isoWeek (d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return Math.ceil(((t - y) / 86400000 + 1) / 7)
}
export function allTips (learn) {
  const out = []
  for (const g of Array.isArray(learn?.guides) ? learn.guides : []) {
    for (const p of g.parts ?? []) for (const t of p.tips ?? []) if (typeof t === 'string' && t.length <= 400) out.push({ guide: g.title, tip: t })
  }
  return out
}
export function tipText (learnPoe1, learnPoe2, now) {
  const w = isoWeek(now)
  const game = w % 2 ? 'PoE1' : 'PoE2'
  const tips = allTips(game === 'PoE1' ? learnPoe1 : learnPoe2)
  if (!tips.length) return ''
  const t = tips[Math.floor(w / 2) % tips.length]
  return `**Tip of the week (${game})**: ${t.tip}\n_From the Orbhoarder guide "${t.guide}" (Learn → Tips and guides)._`
}

// bot_log rows ({ cmd, outcome, n }) → a health line, or '' when nothing failed often enough
export function healthText (rows, threshold = 3) {
  const bad = rows.filter(r => !['ok', 'no-match'].includes(r.outcome))
  const n = bad.reduce((a, r) => a + Number(r.n || 0), 0)
  if (n < threshold) return ''
  return `**Bot health:** ${n} failed commands in the last 24 hours (${bad.map(r => `${r.cmd} ${r.outcome} ${r.n}`).join(', ')}). Check poe.ninja, then the bot log: SELECT * FROM bot_log ORDER BY at DESC LIMIT 20`
}

export function statsText (guild, rows, month) {
  const total = rows.reduce((a, r) => a + Number(r.n || 0), 0)
  const by = rows.map(r => `${r.cmd} ${r.n}`).join(', ')
  return [`**Server stats, ${month}**`,
    `- Members: ${guild?.approximate_member_count ?? '?'} (online now: ${guild?.approximate_presence_count ?? '?'})`,
    `- Bot commands in the last 7 days: ${total}${by ? ` (${by})` : ''}`,
    '- AutoMod catches are in #mod-log above.'].join('\n')
}

// test build post: version, release link, what to test, pinging Testers only
export function testersPost (version, checklist, testersRoleId) {
  const body = String(checklist || '').replace(/^### What to test\s*/i, '').trim()
  let text = `${testersRoleId ? `<@&${testersRoleId}> ` : ''}**Test build ${version} is out.** Copies set to Settings → General → Updates = Testing get it on their next start.\n<https://github.com/${REPO}/releases/tag/v${version}>`
  if (body) text += `\n\n**What to test**\n${body}`
  if (text.length > 1900) text = text.slice(0, text.lastIndexOf('\n', 1850)) + '\n…and more on the release page.'
  return { content: text, allowed_mentions: testersRoleId ? { parse: [], roles: [testersRoleId] } : NO_PINGS }
}

// #bugs forum threads with the "Send to GitHub" tag and without "On GitHub" → what to file
// only a moderated "Send to GitHub" tag counts: a post's author can apply any tag that isn't
export function bugsToFile (threads, forum) {
  const tags = new Map((forum?.available_tags ?? []).map(t => [String(t.name).toLowerCase(), t]))
  const send = tags.get('send to github')?.moderated === true ? tags.get('send to github').id : undefined
  const done = tags.get('on github')?.id
  if (!send) return { send, done, threads: [] }
  return {
    send, done,
    threads: (threads ?? []).filter(t => t.parent_id === forum.id && (t.applied_tags ?? []).includes(send) && !(done && (t.applied_tags ?? []).includes(done)))
  }
}
export function issueFor (thread) {
  // 1 Jan 2027 (his rule: player data only by the player's own choice): the issue on the public
  // repo carries no member's words or name, only a link that opens for server members
  const title = `[Discord bug] #bugs post ${String(thread.id).replace(/\D/g, '').slice(0, 25)}`
  const body = `Reported in the Orbhoarder Discord server, #bugs: https://discord.com/channels/${thread.guild_id}/${thread.id}\n\nA moderator tagged it "Send to GitHub". Read the post in Discord for the details (the bot doesn't copy what members wrote).\n\n---\n_Filed by the Discord posts workflow (tools/discord-posts.mjs)._`
  return { title, body, labels: ['from-discord'] }
}

// ---------- doing it ----------

// ---- milestones (30 Dec 2026, ideas A4, A6, A7, A8) ------------------------------------------
// queued rows → digest messages of whole lines, each under Discord's 2,000 characters
export function milestoneDigests (rows, max = 1900) {
  const out = []
  let cur = { text: '**New milestones**', ids: [] }
  for (const r of rows) {
    const line = milestoneLine(r)
    if (!line) continue
    if (cur.text.length + 1 + line.length > max && cur.ids.length) { out.push(cur); cur = { text: '**New milestones**', ids: [] } }
    cur.text += '\n' + line
    cur.ids.push(r.id)
  }
  if (cur.ids.length) out.push(cur)
  return out
}

// rows marked remove → per message: delete it, or edit it down to the lines still posted (tests)
export function removalPlan (removeRows, postedRows) {
  const plan = []
  for (const msg of new Set(removeRows.filter(r => r.msg_id).map(r => r.msg_id))) {
    const keep = postedRows.filter(r => r.msg_id === msg)
    plan.push(keep.length ? { msg, edit: milestoneDigests(keep, 1990)[0]?.text ?? null } : { msg, edit: null })
  }
  return plan
}

// drops (A4): only items poe.ninja lists are posted, so no free text reaches #drops
export function ninjaKnows (ninjaText, item) {
  return String(ninjaText).includes(`"name":${JSON.stringify(item)}`)
}
export function dropDigests (rows, known, max = 1900) {
  const out = []
  let cur = { text: '**Drops**', ids: [] }
  for (const r of rows) {
    if (!known(r)) continue
    const line = dropLine(r)
    if (!line) continue
    if (cur.text.length + 1 + line.length > max && cur.ids.length) { out.push(cur); cur = { text: '**Drops**', ids: [] } }
    cur.text += '\n' + line
    cur.ids.push(r.id)
  }
  if (cur.ids.length) out.push(cur)
  return out
}

// only plain values go into the D1 command line
// Code review 30 Dec: a post's league must be one poe.ninja lists for that game, and a role code
// counts only for the league that is on now. leagues[game] = { all: Set, current } or missing
// (poe.ninja down: the row waits). Returns which rows to post, which to delete (never posted)
// and which row's role code to clear.
export function leagueGate (rows, leagues) {
  const post = []; const drop = []; const unclaim = []
  for (const r of rows) {
    const l = leagues[r.game]
    if (!l) continue
    if (!l.all.has(r.league)) { drop.push(r); continue }
    post.push(r)
    if (r.claim_hash && r.league !== l.current) unclaim.push(r)
  }
  return { post, drop, unclaim }
}

export const sqlId = v => { const s = String(v); if (!/^[A-Za-z0-9_-]{1,64}$/.test(s)) throw new Error('bad id'); return `'${s}'` }

function bot () {
  const token = process.env.DISCORD_BOT_TOKEN
  if (!token) { console.log('::notice::DISCORD_BOT_TOKEN not set, nothing posted'); process.exit(0) }
  const h = { Authorization: `Bot ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (https://github.com/Deathloom/awakened-poe-trade, 1)' }
  return async (path, init = {}) => {
    const r = await fetch(API + path, { ...init, headers: { ...h, ...(init.headers ?? {}) } })
    if (r.status === 204) return null
    const j = await r.json().catch(() => null)
    if (!r.ok) throw new Error(`Discord ${init.method ?? 'GET'} ${path.split('?')[0]}: ${r.status} ${j?.message ?? ''}`)
    return j
  }
}

async function channelByName (d, name, types = [0, 5]) {
  const chans = await d(`/guilds/${GUILD}/channels`)
  return (chans ?? []).find(c => c.name === name && types.includes(c.type))
}

async function post (d, channelName, payload) {
  const ch = await channelByName(d, channelName)
  if (!ch) { console.log(`::warning::No #${channelName} the bot can see`); return }
  await d(`/channels/${ch.id}/messages`, { method: 'POST', body: JSON.stringify({ allowed_mentions: NO_PINGS, ...payload }) })
  console.log(`Posted in #${channelName}`)
}

async function ninjaJson (url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
  if (!r.ok) throw new Error(`poe.ninja ${r.status}`)
  return r
}

function pickLeague (index) {
  for (const l of index?.economyLeagues ?? []) {
    const n = l?.name ?? ''
    if (n && !/hardcore|\bhc\b|ssf|solo self|ruthless|\(pl\d+\)|standard|qualifier|exilecon|event|race/i.test(n)) return n
  }
  return ''
}

// the locked wrangler from worker/package-lock.json (the workflow installs it); npx for a local run
const WRANGLER = resolve('worker/node_modules/.bin/wrangler')
function wrangler () { return existsSync(WRANGLER) ? [WRANGLER, []] : ['npx', ['--yes', 'wrangler@4.173.1']] }

// reads D1 through wrangler (Actions secrets CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID)
function d1 (sql) {
  if (!process.env.CLOUDFLARE_API_TOKEN) return null
  try {
    const [cmd, pre] = wrangler()
    const out = execFileSync(cmd, [...pre, 'd1', 'execute', 'orbhoarder-private', '--remote', '--json', '--command', sql], { cwd: 'worker', encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return JSON.parse(out)?.[0]?.results ?? []
  } catch (e) { console.log(`::warning::D1 read failed: ${String(e.message).slice(0, 200)}`); return null }
}

async function daily (now = new Date()) {
  const d = bot()
  // movers, both games
  try {
    const i1 = await (await ninjaJson(`${NINJA}/poe1/api/data/index-state`)).json()
    const l1 = pickLeague(i1)
    if (l1) {
      const blob = await (await ninjaJson(`${NINJA}/poe1/api/economy/current/dense/overviews?league=${encodeURIComponent(l1)}&language=en`)).text()
      const t = moversText('PoE1', l1, poe1Movers(blob), 'chaos')
      if (t) await post(d, 'price-checks', { content: t })
    }
  } catch (e) { console.log(`::warning::PoE1 movers: ${e.message}`) }
  try {
    const i2 = await (await ninjaJson(`${NINJA}/poe2/api/data/index-state`)).json()
    const l2 = pickLeague(i2)
    if (l2) {
      const lists = []
      for (const [path, type] of [['exchange/current/overview', 'Currency'], ['exchange/current/overview', 'Essences'], ['exchange/current/overview', 'Runes'], ['stash/current/item/overview', 'UniqueWeapons'], ['stash/current/item/overview', 'UniqueArmours'], ['stash/current/item/overview', 'UniqueAccessories']]) {
        try { lists.push(await (await ninjaJson(`${NINJA}/poe2/api/economy/${path}?league=${encodeURIComponent(l2)}&type=${type}`)).json()) } catch {}
      }
      const t = moversText('PoE2', l2, poe2Movers(lists), 'divine')
      if (t) await post(d, 'price-checks', { content: t })
    }
  } catch (e) { console.log(`::warning::PoE2 movers: ${e.message}`) }
  // showcase picks on Thursdays (SHOWCASE_PICKS=off in the repo's Actions variables turns it off)
  if (now.getUTCDay() === 4 && process.env.SHOWCASE_PICKS !== 'off') await showcasePicks(d, now)
  // most played builds on Mondays (META_BUILDS=off in the repo's Actions variables turns it off)
  if (now.getUTCDay() === 1 && process.env.META_BUILDS !== 'off') await metaBuilds(d, now)
  // tip of the week on Mondays
  if (now.getUTCDay() === 1) {
    try {
      const l1 = JSON.parse(readFileSync('renderer/public/data/learn/learn-poe1.json', 'utf8'))
      const l2 = JSON.parse(readFileSync('renderer/public/data/learn/learn-poe2.json', 'utf8'))
      const t = tipText(l1, l2, now)
      if (t) await post(d, 'general', { content: t })
    } catch (e) { console.log(`::warning::tip: ${e.message}`) }
  }
  // bot health from the bot log
  const sinceDay = Math.floor(now / 1000) - 24 * 3600
  const rows = d1(`SELECT cmd, outcome, COUNT(*) AS n FROM bot_log WHERE at >= ${sinceDay} GROUP BY cmd, outcome`)
  if (rows) {
    const t = healthText(rows)
    if (t) await post(d, 'mod-log', { content: t })
  }
  // server stats on the 1st
  if (now.getUTCDate() === 1) {
    try {
      const g = await d(`/guilds/${GUILD}?with_counts=true`)
      const week = d1(`SELECT cmd, COUNT(*) AS n FROM bot_log WHERE at >= ${Math.floor(now / 1000) - 7 * 24 * 3600} GROUP BY cmd`) ?? []
      await post(d, 'mod-log', { content: statsText(g, week, now.toISOString().slice(0, 7)) })
    } catch (e) { console.log(`::warning::stats: ${e.message}`) }
  }
}

async function metaBuilds (d, now) {
  const ch = await channelByName(d, 'meta-builds')
  if (!ch) { console.log('::warning::No #meta-builds the bot can see'); return }
  const week = isoWeek(now)
  // no double posts: a rerun the same week finds its own post
  const last = await d(`/channels/${ch.id}/messages?limit=20`)
  const me = await d('/users/@me')
  for (const [game, label] of [['poe1', 'PoE1'], ['poe2', 'PoE2']]) {
    try {
      if ((last ?? []).some(m => m.author?.id === me.id && m.content?.startsWith(`**${label} most played builds`) && m.content.includes(`, week ${week}**`))) continue
      const league = pickLeague(await (await ninjaJson(`${NINJA}/${game}/api/data/index-state`)).json())
      const lb = metaLeague(await (await ninjaJson(`${NINJA}/${game}/api/data/build-index-state`)).json(), league)
      const t = lb && metaBuildsText(label, lb, week, `${NINJA}/${game}/builds/${encodeURIComponent(lb.leagueUrl ?? '')}`)
      if (t) await d(`/channels/${ch.id}/messages`, { method: 'POST', body: JSON.stringify({ content: t, allowed_mentions: NO_PINGS }) })
      if (t) console.log(`Posted ${label} meta builds`)
    } catch (e) { console.log(`::warning::${label} meta builds: ${e.message}`) }
  }
}

async function showcasePicks (d, now) {
  const forum = await channelByName(d, 'build-showcase', [15])
  const ch = await channelByName(d, 'showcase-picks')
  if (!forum || !ch) { console.log('::warning::No #build-showcase forum or #showcase-picks the bot can see'); return }
  const week = isoWeek(now)
  const me = await d('/users/@me')
  const last = await d(`/channels/${ch.id}/messages?limit=20`)
  if ((last ?? []).some(m => m.author?.id === me.id && m.content?.startsWith(`**Showcase picks, week ${week}:**`))) { console.log('Showcase picks already posted this week'); return }
  const since = now.getTime() - 7 * 86400000
  const pickTag = (forum.available_tags ?? []).find(t => t.name?.toLowerCase() === PICK_ME.toLowerCase())?.id
  if (!pickTag) { console.log(`::warning::#build-showcase has no "${PICK_ME}" tag yet (the Discord setup job adds it)`); return }
  const active = (await d(`/guilds/${GUILD}/threads/active`))?.threads ?? []
  const archived = (await d(`/channels/${forum.id}/threads/archived/public?limit=50`))?.threads ?? []
  const seen = new Set()
  const threads = []
  for (const t of [...active, ...archived]) {
    if (t.parent_id !== forum.id || seen.has(t.id) || !(t.applied_tags ?? []).includes(pickTag)) continue
    seen.add(t.id)
    const created = snowflakeMs(t.id)
    if (created < since) continue
    // a forum post's first message has the thread's id
    let fire = 0
    try {
      const m = await d(`/channels/${t.id}/messages/${t.id}`)
      fire = (m?.reactions ?? []).find(r => r.emoji?.name === FIRE && !r.emoji?.id)?.count ?? 0
    } catch (e) { console.log(`::warning::${e.message}`) }
    threads.push({ id: t.id, name: t.name ?? '', created, fire })
    if (threads.length >= 60) break
  }
  const t = showcasePicksText(threads, week, since)
  if (!t) { console.log('No showcase post got a fire this week, nothing posted'); return }
  await d(`/channels/${ch.id}/messages`, { method: 'POST', body: JSON.stringify({ content: t, allowed_mentions: NO_PINGS }) })
  console.log('Posted showcase picks')
}

async function bugs () {
  const d = bot()
  const forum = await channelByName(d, 'bugs', [15])
  if (!forum) { console.log('No #bugs forum'); return }
  const { threads: active } = await d(`/guilds/${GUILD}/threads/active`)
  const { send, done, threads } = bugsToFile(active, forum)
  if (!send) { console.log('::notice::#bugs has no moderated "Send to GitHub" tag yet (Discord setup adds it)'); return }
  for (const t of threads) {
    const issue = issueFor(t)
    try { execFileSync('gh', ['label', 'create', 'from-discord', '--color', '5865F2', '--description', 'Reported in the Orbhoarder Discord server'], { stdio: 'ignore' }) } catch {}
    const url = execFileSync('gh', ['issue', 'create', '--repo', REPO, '--title', issue.title, '--body', issue.body, '--label', 'from-discord'], { encoding: 'utf8' }).trim()
    console.log(`Filed ${url} for thread ${t.id}`)
    try {
      const tags = [...(t.applied_tags ?? []).filter(x => x !== send), ...(done ? [done] : [])].slice(0, 5)
      await d(`/channels/${t.id}`, { method: 'PATCH', body: JSON.stringify({ applied_tags: tags }) })
    } catch (e) { console.log(`::warning::could not retag ${t.id}: ${e.message}`) }
    try { await d(`/channels/${t.id}/messages`, { method: 'POST', body: JSON.stringify({ content: `Filed on GitHub: <${url}>`, allowed_mentions: NO_PINGS }) }) } catch {}
  }
}

async function testers (version, checklistFile) {
  const d = bot()
  let checklist = ''
  try { checklist = readFileSync(checklistFile, 'utf8') } catch {}
  const roles = await d(`/guilds/${GUILD}/roles`)
  const role = (roles ?? []).find(r => r.name === 'Testers')
  await post(d, 'testers', testersPost(version, checklist, role?.id))
}

// a D1 write that must happen: stop the run rather than post again next hour (code review 30 Dec)
function d1Must (sql) {
  const r = d1(sql)
  if (r == null) throw new Error('D1 write failed, stopping so nothing is posted twice')
  return r
}

// Take down removed posts: delete a message, or edit it down to the lines still posted.
// A row goes only once its message is gone (or never existed); others wait for the next run.
async function takeDown (d, ch, table, removeRows, postedRows, render) {
  const done = removeRows.filter(r => !r.msg_id).map(r => r.id)
  for (const msg of [...new Set(removeRows.filter(r => r.msg_id).map(r => r.msg_id))]) {
    const keep = postedRows.filter(r => r.msg_id === msg)
    try {
      if (keep.length) await d(`/channels/${ch.id}/messages/${msg}`, { method: 'PATCH', body: JSON.stringify({ content: render(keep), allowed_mentions: NO_PINGS }) })
      else await d(`/channels/${ch.id}/messages/${msg}`, { method: 'DELETE' })
    } catch (e) {
      if (!/: 404 /.test(e.message + ' ')) { console.log(`::warning::${e.message} (tried again next run)`); continue }
    }
    for (const r of removeRows) if (r.msg_id === msg) done.push(r.id)
  }
  if (done.length) d1Must(`DELETE FROM ${table} WHERE status = 'remove' AND id IN (${done.map(sqlId).join(',')})`)
  return done.length
}

// After posting a digest: its rows get the message id whatever their status, so a row marked
// remove while the post went out is taken down on the next run.
function markPosted (table, msgId, ids) {
  d1Must(`UPDATE ${table} SET msg_id = ${sqlId(msgId)}, status = CASE WHEN status = 'queued' THEN 'posted' ELSE status END WHERE id IN (${ids.map(sqlId).join(',')})`)
}

async function ninjaLeagues (games) {
  const out = {}
  for (const game of games) {
    try {
      const idx = await (await ninjaJson(`${NINJA}/${game}/api/data/index-state`)).json()
      const all = new Set((idx?.economyLeagues ?? []).map(l => l?.name).filter(Boolean))
      if (all.size) out[game] = { all, current: pickLeague(idx), idx }
    } catch (e) { console.log(`::warning::poe.ninja leagues for ${game}: ${e.message}`) }
  }
  return out
}

async function milestones () {
  const d = bot()
  if (!process.env.CLOUDFLARE_API_TOKEN) { console.log('::notice::No Cloudflare token, milestones skipped'); return }
  const ch = await channelByName(d, 'milestones')
  if (!ch) { console.log('::warning::No #milestones the bot can see'); return }
  // 1. take down posts players removed (A6)
  const remove = d1("SELECT id, msg_id FROM milestones WHERE status = 'remove'") ?? []
  if (remove.length) {
    const msgs = [...new Set(remove.filter(r => r.msg_id).map(r => r.msg_id))]
    const posted = msgs.length ? (d1(`SELECT id, mkey, game, league, cls, name, msg_id FROM milestones WHERE status = 'posted' AND msg_id IN (${msgs.map(sqlId).join(',')})`) ?? []) : []
    const n = await takeDown(d, ch, 'milestones', remove, posted, keep => milestoneDigests(keep, 1990)[0]?.text ?? '**New milestones**')
    console.log(`Removed ${n} milestone post(s)`)
  }
  // 2. post the queue as digests (A8), oldest first, no pings
  const queued = d1("SELECT id, mkey, game, league, cls, name, claim_hash FROM milestones WHERE status = 'queued' ORDER BY at LIMIT 200") ?? []
  const gate = leagueGate(queued, queued.length ? await ninjaLeagues(new Set(queued.map(r => r.game))) : {})
  if (gate.drop.length) {
    d1Must(`DELETE FROM milestones WHERE status = 'queued' AND id IN (${gate.drop.map(r => sqlId(r.id)).join(',')})`)
    console.log(`Dropped ${gate.drop.length} milestone(s) for a league poe.ninja doesn't list`)
  }
  if (gate.unclaim.length) d1Must(`UPDATE milestones SET claim_hash = NULL WHERE id IN (${gate.unclaim.map(r => sqlId(r.id)).join(',')})`)
  for (const dg of milestoneDigests(gate.post)) {
    const m = await d(`/channels/${ch.id}/messages`, { method: 'POST', body: JSON.stringify({ content: dg.text, allowed_mentions: NO_PINGS }) })
    markPosted('milestones', m.id, dg.ids)
    console.log(`Posted ${dg.ids.length} milestone(s)`)
  }
  // 3. roles for /claim codes (A7); the Discord id is cleared once the role is given or fails
  const claims = d1("SELECT id, mkey, claim_user FROM milestones WHERE claim_user IS NOT NULL") ?? []
  if (claims.length) {
    const roles = await d(`/guilds/${GUILD}/roles`)
    const me = await d('/users/@me')
    const member = await d(`/guilds/${GUILD}/members/${me.id}`)
    const top = Math.max(0, ...(roles ?? []).filter(r => member?.roles?.includes(r.id)).map(r => r.position))
    for (const c of claims) {
      const role = (roles ?? []).find(r => r.name === MILESTONES[c.mkey]?.role)
      if (!role) console.log(`::warning::No role for ${c.mkey}`)
      else if (role.position >= top) console.log(`::warning::The bot's role must sit above "${role.name}" in Server Settings → Roles to give it`)
      else {
        try { await d(`/guilds/${GUILD}/members/${String(c.claim_user).replace(/\D/g, '')}/roles/${role.id}`, { method: 'PUT', headers: { 'X-Audit-Log-Reason': 'Orbhoarder milestone claim' } }) } catch (e) { console.log(`::warning::${e.message}`) }
      }
      d1(`UPDATE milestones SET claim_user = NULL WHERE id = ${sqlId(c.id)}`)
    }
    console.log(`Handled ${claims.length} role claim(s)`)
  }
  // 4. drops (A4): taken down on Remove my posts, then the queue posted in #drops
  await drops(d)
  // 5. after 30 days a posted row keeps only what "Remove my posts" needs (account, message id);
  //    the post's name and class are cleared. Old daily limits go.
  const cutoff = Math.floor(Date.now() / 1000) - KEEP_DAYS * 86400
  d1(`UPDATE milestones SET name = NULL, cls = NULL WHERE at < ${cutoff} AND status = 'posted'`)
  d1(`UPDATE drops SET name = NULL WHERE at < ${cutoff} AND status = 'posted'`)
  d1(`DELETE FROM milestone_limits WHERE day < ${Math.floor(Date.now() / 86400000) - 7}`)
}

// PoE2 lists the drops check names against: the same ones the bot's /price reads
const POE2_DROP_LISTS = [
  ['Currency', true], ['Fragments', true], ['Abyss', true], ['UncutGems', true], ['LineageSupportGems', true],
  ['Essences', true], ['SoulCores', true], ['Idols', true], ['Runes', true], ['Ritual', true], ['Expedition', true],
  ['Delirium', true], ['Breach', true], ['Verisium', true], ['Forgemarks', true],
  ['UniqueWeapons', false], ['UniqueArmours', false], ['UniqueAccessories', false], ['UniqueFlasks', false],
  ['UniqueCharms', false], ['UniqueJewels', false], ['UniqueSanctumRelics', false], ['UniqueTablets', false]
]

async function drops (d) {
  const ch = await channelByName(d, 'drops')
  if (!ch) { console.log('::warning::No #drops the bot can see'); return }
  const remove = d1("SELECT id, msg_id FROM drops WHERE status = 'remove'") ?? []
  if (remove.length) {
    const msgs = [...new Set(remove.filter(r => r.msg_id).map(r => r.msg_id))]
    const posted = msgs.length ? (d1(`SELECT id, item, band, game, league, name, msg_id FROM drops WHERE status = 'posted' AND msg_id IN (${msgs.map(sqlId).join(',')})`) ?? []) : []
    await takeDown(d, ch, 'drops', remove, posted, keep => dropDigests(keep, () => true, 1990)[0]?.text ?? '**Drops**')
  }
  const queued = d1("SELECT id, item, band, game, league, name FROM drops WHERE status = 'queued' ORDER BY at LIMIT 100") ?? []
  if (!queued.length) return
  const leagues = await ninjaLeagues(new Set(queued.map(r => r.game)))
  const gate = leagueGate(queued, leagues)
  if (gate.drop.length) {
    d1(`DELETE FROM drops WHERE status = 'queued' AND id IN (${gate.drop.map(r => sqlId(r.id)).join(',')})`)
    console.log(`Dropped ${gate.drop.length} share(s) for a league poe.ninja doesn't list`)
  }
  const text = {}
  for (const game of new Set(gate.post.map(r => r.game))) {
    try {
      const league = leagues[game].current
      if (game === 'poe1') text.poe1 = await (await ninjaJson(`${NINJA}/poe1/api/economy/current/dense/overviews?league=${encodeURIComponent(league)}&language=en`)).text()
      else {
        const parts = []
        for (const [type, cx] of POE2_DROP_LISTS) {
          try { parts.push(await (await ninjaJson(`${NINJA}/poe2/api/economy/${cx ? 'exchange/current/overview' : 'stash/current/item/overview'}?league=${encodeURIComponent(league)}&type=${type}`)).text()) } catch {}
        }
        if (parts.length) text.poe2 = parts.join('\n')
      }
    } catch (e) { console.log(`::warning::poe.ninja for drops: ${e.message}`) }
  }
  // no poe.ninja text for a game: leave its drops queued for the next run
  const ready = gate.post.filter(r => text[r.game])
  const known = r => ninjaKnows(text[r.game], r.item)
  for (const dg of dropDigests(ready, known)) {
    const m = await d(`/channels/${ch.id}/messages`, { method: 'POST', body: JSON.stringify({ content: dg.text, allowed_mentions: NO_PINGS }) })
    markPosted('drops', m.id, dg.ids)
  }
  const unknown = ready.filter(r => !known(r))
  if (unknown.length) {
    d1(`DELETE FROM drops WHERE status = 'queued' AND id IN (${unknown.map(r => sqlId(r.id)).join(',')})`)
    console.log(`Dropped ${unknown.length} share(s) poe.ninja doesn't list`)
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, a, b] = process.argv.slice(2)
  const run = cmd === 'daily' ? daily() : cmd === 'meta' ? metaBuilds(bot(), new Date()) : cmd === 'showcase' ? showcasePicks(bot(), new Date()) : cmd === 'bugs' ? bugs() : cmd === 'milestones' ? milestones() : cmd === 'testers' && /^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(a ?? '') ? testers(a, b) : null
  if (!run) { console.error('Use: node tools/discord-posts.mjs daily | meta | showcase | bugs | milestones | testers <version> <checklist.md>'); process.exit(2) }
  run.catch(e => { console.log(`::warning::${e.message}`) })
}
