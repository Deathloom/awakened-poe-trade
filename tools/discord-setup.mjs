// Sets up the Orbhoarder Discord server from discord/server.json. Run by the Discord setup
// workflow: on a PR it only prints the plan; on dev it applies it.
//   DISCORD_BOT_TOKEN=… node tools/discord-setup.mjs --plan     (read only, print what would change)
//   DISCORD_BOT_TOKEN=… node tools/discord-setup.mjs --apply    (make the changes)
// It adds and changes; it never deletes a channel, role, overwrite, message or AutoMod rule.
// Anything on the server that the layout doesn't name is listed as kept. The token is only
// sent to discord.com and never printed. planSetup() is pure and tested in
// tests/discord-setup.test.mjs.
import { readFileSync, appendFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { idsFromToml } from './discord-commands.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const API = 'https://discord.com/api/v10'

export const TYPE = { text: 0, voice: 2, category: 4, announcement: 5, forum: 15 }
const P = {
  ADD_REACTIONS: 1n << 6n,
  VIEW: 1n << 10n,
  SEND: 1n << 11n,
  MANAGE_MESSAGES: 1n << 13n,
  EMBED: 1n << 14n,
  ATTACH: 1n << 15n,
  HISTORY: 1n << 16n,
  CONNECT: 1n << 20n,
  SPEAK: 1n << 21n,
  CREATE_PUBLIC_THREADS: 1n << 35n,
  CREATE_PRIVATE_THREADS: 1n << 36n,
  SEND_THREADS: 1n << 38n
}
const bits = (...xs) => xs.reduce((a, b) => a | b, 0n).toString()

const lower = s => String(s ?? '').toLowerCase()

// the permission overwrites a channel should have (role id or member id → allow/deny)
export function wantedOverwrites (ch, ctx) {
  const out = []
  if (ch.readonly) {
    out.push({ id: ctx.guildId, type: 0, allow: '0', deny: bits(P.SEND, P.SEND_THREADS, P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS) })
    if (ctx.roleIds.moderators) out.push({ id: ctx.roleIds.moderators, type: 0, allow: bits(P.SEND), deny: '0' })
    out.push({ id: ctx.botId, type: 1, allow: bits(P.VIEW, P.SEND, P.EMBED, P.ATTACH, P.HISTORY, P.MANAGE_MESSAGES), deny: '0' })
  }
  if (Array.isArray(ch.private_to)) {
    out.push({ id: ctx.guildId, type: 0, allow: '0', deny: bits(P.VIEW) })
    for (const key of ch.private_to) {
      if (ctx.roleIds[key]) out.push({ id: ctx.roleIds[key], type: 0, allow: bits(P.VIEW, P.SEND, P.HISTORY), deny: '0' })
    }
    out.push({ id: ctx.botId, type: 1, allow: bits(P.VIEW, P.SEND, P.EMBED, P.HISTORY), deny: '0' })
  }
  return out
}

function sameOverwrite (have, want) {
  return have && String(have.allow) === want.allow && String(have.deny) === want.deny && Number(have.type) === want.type
}

// state: { guild, roles, channels, automod, botId, botMessages: { [channelId]: [{id, content, pinned}] } }
// → { actions, notes }. Every action is one Discord call; ids of things not made yet are
// "new:<what>" and are filled in by applySetup.
export function planSetup (layout, state) {
  const actions = []
  const notes = []
  const guild = state.guild
  const guildId = guild.id
  const community = Array.isArray(guild.features) && guild.features.includes('COMMUNITY')
  const roles = state.roles.map(r => ({ ...r }))
  const channels = state.channels.map(c => ({ ...c, permission_overwrites: [...(c.permission_overwrites ?? [])] }))
  const add = (a) => actions.push(a)

  // ---- server settings (the icon only when the server has none)
  const g = layout.guild ?? {}
  const patch = {}
  for (const k of ['name', 'verification_level', 'default_message_notifications', 'explicit_content_filter']) {
    if (g[k] !== undefined && guild[k] !== g[k]) patch[k] = g[k]
  }
  if (g.icon && !guild.icon) patch.icon = { file: g.icon }
  if (Object.keys(patch).length) {
    add({ what: `Server settings: ${Object.keys(patch).join(', ')}`, method: 'PATCH', path: `/guilds/${guildId}`, body: patch })
  }

  // ---- roles: found by id or name; only made, never renamed when keep_name
  const roleIds = {}
  for (const r of layout.roles ?? []) {
    let have = r.id ? roles.find(x => x.id === r.id) : roles.find(x => lower(x.name) === lower(r.name) && !x.managed)
    if (!have && r.id) { notes.push(`Role ${r.key} (${r.id}) is not on the server; skipped`); continue }
    if (!have) {
      const ref = `new:role:${r.key}`
      add({ what: `Create role ${r.name}`, method: 'POST', path: `/guilds/${guildId}/roles`, ref, body: { name: r.name, color: r.color ?? 0, hoist: !!r.hoist, mentionable: !!r.mentionable, permissions: '0' } })
      have = { id: ref, name: r.name }
      roles.push(have)
    } else if (!r.keep_name && r.name) {
      const p = {}
      if (have.name !== r.name) p.name = r.name
      if (r.color !== undefined && have.color !== r.color) p.color = r.color
      if (r.hoist !== undefined && !!have.hoist !== !!r.hoist) p.hoist = !!r.hoist
      if (r.mentionable !== undefined && !!have.mentionable !== !!r.mentionable) p.mentionable = !!r.mentionable
      if (Object.keys(p).length) add({ what: `Update role ${have.name}: ${Object.keys(p).join(', ')}`, method: 'PATCH', path: `/guilds/${guildId}/roles/${have.id}`, body: p })
    }
    roleIds[r.key] = have.id
  }
  const ctx = { guildId, botId: state.botId, roleIds }

  // ---- categories and channels, matched by name (and kind) anywhere on the server
  const named = new Set()
  const findChannel = (name, types) => channels.find(c => lower(c.name) === lower(name) && types.includes(c.type))
  for (const cat of layout.categories ?? []) {
    let have = findChannel(cat.name, [TYPE.category])
    if (!have) {
      const ref = `new:category:${cat.name}`
      add({ what: `Create category ${cat.name}`, method: 'POST', path: `/guilds/${guildId}/channels`, ref, body: { name: cat.name, type: TYPE.category } })
      have = { id: ref, name: cat.name, type: TYPE.category, permission_overwrites: [] }
      channels.push(have)
    }
    named.add(have.id)
    for (const ch of cat.channels ?? []) {
      let type = TYPE[ch.type ?? 'text']
      if (ch.type === 'announcement' && !community) type = TYPE.text
      if (ch.needs_community && !community) { notes.push(`#${ch.name} (${ch.type}) waits for Community to be turned on`); continue }
      const kinds = type === TYPE.voice ? [TYPE.voice] : type === TYPE.forum ? [TYPE.forum] : [TYPE.text, TYPE.announcement]
      let c = findChannel(ch.name, kinds)
      const label = type === TYPE.voice ? `voice ${ch.name}` : `#${ch.name}`
      const overwrites = wantedOverwrites(ch, ctx)
      if (!c) {
        const ref = `new:channel:${ch.name}`
        const body = { name: ch.name, type, parent_id: have.id }
        if (ch.topic && type !== TYPE.voice) body.topic = ch.topic
        if (overwrites.length) body.permission_overwrites = overwrites
        add({ what: `Create ${label} in ${cat.name}`, method: 'POST', path: `/guilds/${guildId}/channels`, ref, body })
        c = { id: ref, name: ch.name, type, parent_id: have.id, topic: ch.topic, permission_overwrites: overwrites }
        channels.push(c)
      } else {
        const p = {}
        if (c.parent_id !== have.id) p.parent_id = have.id
        if (ch.topic && type !== TYPE.voice && (c.topic ?? '') !== ch.topic) p.topic = ch.topic
        if (c.type === TYPE.text && type === TYPE.announcement) p.type = TYPE.announcement
        if (Object.keys(p).length) add({ what: `Update ${label}: ${Object.keys(p).join(', ')}`, method: 'PATCH', path: `/channels/${c.id}`, body: p })
        for (const o of overwrites) {
          const ex = c.permission_overwrites.find(x => x.id === o.id)
          if (!sameOverwrite(ex, o)) {
            const who = o.id === guildId ? '@everyone' : o.id === state.botId ? 'the bot' : `role ${roles.find(r => r.id === o.id)?.name ?? o.id}`
            add({ what: `Permissions on ${label} for ${who}`, method: 'PUT', path: `/channels/${c.id}/permissions/${o.id}`, body: { type: o.type, allow: o.allow, deny: o.deny } })
          }
        }
      }
      named.add(c.id)
      ch._id = c.id

      // ---- the bot's post in this channel: edited in place, pinned once
      if (ch.post && layout.posts?.[ch.post]) {
        const content = layout.posts[ch.post]
        const mine = (state.botMessages?.[c.id] ?? [])[0]
        if (!mine) {
          const ref = `new:message:${ch.name}`
          add({ what: `Post the ${ch.post} message in #${ch.name}`, method: 'POST', path: `/channels/${c.id}/messages`, ref, body: { content, allowed_mentions: { parse: [] } } })
          add({ what: `Pin it`, method: 'PUT', path: `/channels/${c.id}/messages/pins/${ref}`, optional: true })
        } else if (mine.content !== content) {
          add({ what: `Update the ${ch.post} message in #${ch.name}`, method: 'PATCH', path: `/channels/${c.id}/messages/${mine.id}`, body: { content, allowed_mentions: { parse: [] } } })
        }
      }
    }
  }
  for (const c of channels) {
    if (!named.has(c.id) && !String(c.id).startsWith('new:')) {
      notes.push(`Kept, not in the layout: ${c.type === TYPE.category ? 'category' : c.type === TYPE.voice ? 'voice' : '#'}${c.type === TYPE.category ? ' ' : ''}${c.name}`)
    }
  }
  const layoutRoles = new Set(Object.values(roleIds))
  for (const r of roles) {
    if (r.id !== guildId && !r.managed && !layoutRoles.has(r.id)) notes.push(`Kept, not in the layout: role ${r.name}`)
  }

  // ---- AutoMod: made when missing, left alone when there (edit in Discord)
  const exempt = (layout.automod_exempt_roles ?? []).map(k => roleIds[k]).filter(Boolean)
  for (const rule of layout.automod ?? []) {
    if ((state.automod ?? []).some(x => x.name === rule.name)) continue
    if (rule.trigger_type === 3 && (state.automod ?? []).some(x => x.trigger_type === 3)) { notes.push('A spam AutoMod rule already exists; kept'); continue }
    const meta = {}
    if (rule.regex_patterns) meta.regex_patterns = rule.regex_patterns
    if (rule.mention_total_limit) { meta.mention_total_limit = rule.mention_total_limit; meta.mention_raid_protection_enabled = true }
    add({
      what: `AutoMod rule: ${rule.name}`,
      method: 'POST',
      path: `/guilds/${guildId}/auto-moderation/rules`,
      body: {
        name: rule.name,
        event_type: 1,
        trigger_type: rule.trigger_type,
        trigger_metadata: meta,
        actions: [{ type: 1, metadata: { custom_message: 'Blocked by the Orbhoarder server rules (see #rules).' } }],
        enabled: true,
        exempt_roles: exempt
      }
    })
  }

  // ---- Community only: rules and updates channels, description, welcome screen
  const idOf = name => channels.find(c => lower(c.name) === lower(name) && c.type !== TYPE.category && c.type !== TYPE.voice)?.id
  if (community && layout.community) {
    const lc = layout.community
    const p = {}
    const rules = idOf(lc.rules_channel)
    const updates = idOf(lc.updates_channel)
    if (rules && guild.rules_channel_id !== rules) p.rules_channel_id = rules
    if (updates && guild.public_updates_channel_id !== updates) p.public_updates_channel_id = updates
    if (g.description && guild.description !== g.description) p.description = g.description
    if (Object.keys(p).length) add({ what: `Community settings: ${Object.keys(p).join(', ')}`, method: 'PATCH', path: `/guilds/${guildId}`, body: p })
    const ws = lc.welcome_screen
    if (ws) {
      const welcome = ws.channels.map(w => ({ channel_id: idOf(w.channel), description: w.description, emoji_name: w.emoji })).filter(w => w.channel_id)
      const same = state.welcomeScreen && state.welcomeScreen.description === ws.description &&
        JSON.stringify((state.welcomeScreen.welcome_channels ?? []).map(w => [w.channel_id, w.description, w.emoji_name])) ===
        JSON.stringify(welcome.map(w => [w.channel_id, w.description, w.emoji_name]))
      if (!same) add({ what: 'Welcome screen', method: 'PATCH', path: `/guilds/${guildId}/welcome-screen`, body: { enabled: true, description: ws.description, welcome_channels: welcome } })
    }
  } else if (layout.community) {
    notes.push('Community is off: forums, the welcome screen and the rules and updates channels wait for it (Server Settings → Enable Community, Gerhard)')
  }
  return { actions, notes }
}

// ---------------------------------------------------------------- talking to Discord

function sleep (ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

export function makeClient (token, doFetch = fetch) {
  return async function call (method, path, body) {
    for (let tries = 0; tries < 6; tries++) {
      const res = await doFetch(API + path, {
        method,
        headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (https://github.com/Deathloom/awakened-poe-trade, 1) Orbhoarder-setup' },
        body: body === undefined ? undefined : JSON.stringify(body)
      })
      if (res.status === 429) {
        const j = await res.json().catch(() => ({}))
        await sleep(Math.min(30, Number(j.retry_after) || 2) * 1000 + 250)
        continue
      }
      const text = await res.text()
      if (!res.ok) {
        const err = new Error(`Discord answered ${res.status} to ${method} ${path.replace(/\d{15,22}/g, '…')}: ${text.slice(0, 300)}`)
        err.status = res.status
        throw err
      }
      return text ? JSON.parse(text) : null
    }
    throw new Error(`Discord kept rate limiting ${method} ${path}`)
  }
}

export async function readState (call, guildId) {
  const me = await call('GET', '/users/@me')
  const guild = await call('GET', `/guilds/${guildId}`)
  const roles = await call('GET', `/guilds/${guildId}/roles`)
  const channels = await call('GET', `/guilds/${guildId}/channels`)
  let automod = []
  try { automod = await call('GET', `/guilds/${guildId}/auto-moderation/rules`) } catch {}
  let welcomeScreen = null
  try { welcomeScreen = await call('GET', `/guilds/${guildId}/welcome-screen`) } catch {}
  const botMessages = {}
  for (const c of channels) {
    if (c.type !== TYPE.text && c.type !== TYPE.announcement) continue
    try {
      const msgs = await call('GET', `/channels/${c.id}/messages?limit=50`)
      botMessages[c.id] = msgs.filter(m => m.author?.id === me.id).reverse()
    } catch {}
  }
  return { guild, roles, channels, automod, welcomeScreen, botId: me.id, botMessages }
}

// runs the actions in order, putting the real ids of things it made into later actions
export async function applySetup (call, actions, log = console.log, readFile = p => readFileSync(join(root, p))) {
  const ids = new Map()
  const fill = v => {
    if (typeof v === 'string') return v.replace(/new:[a-z]+:[^/"]+/g, m => ids.get(m) ?? m)
    if (Array.isArray(v)) return v.map(fill)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]))
    return v
  }
  let done = 0
  for (const a of actions) {
    let body = fill(a.body)
    if (body?.icon?.file) body = { ...body, icon: 'data:image/png;base64,' + readFile(body.icon.file).toString('base64') }
    try {
      const out = await call(a.method, fill(a.path), body)
      if (a.ref && out?.id) ids.set(a.ref, out.id)
      done++
      log(`done: ${a.what}`)
    } catch (e) {
      if (a.optional) { log(`skipped: ${a.what} (${e.message})`); continue }
      log(`FAILED: ${a.what}: ${e.message}`)
      throw e
    }
    await sleep(350)
  }
  return done
}

function summary (lines) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n')
}

async function main () {
  const apply = process.argv.includes('--apply')
  const token = process.env.DISCORD_BOT_TOKEN
  const { app, guild } = idsFromToml(readFileSync(join(root, 'worker/wrangler.toml'), 'utf8'))
  if (!token) {
    console.log('::notice::Actions secret DISCORD_BOT_TOKEN not set yet, nothing done')
    summary(['Discord setup: DISCORD_BOT_TOKEN not set yet, nothing done.'])
    return
  }
  const layout = JSON.parse(readFileSync(join(root, 'discord/server.json'), 'utf8'))
  const call = makeClient(token)
  let state
  try {
    state = await readState(call, guild)
  } catch (e) {
    if (e.status !== 403 && e.status !== 404) throw e
    // say which servers the bot is in (names only matter to Gerhard; ids are public)
    let servers = []
    let me = null
    try { me = await call('GET', '/users/@me') } catch {}
    try { servers = await call('GET', '/users/@me/guilds') } catch {}
    // the application's own install settings, to see why an invite didn't add the bot
    try {
      const a = await call('GET', '/applications/@me')
      const g = a?.integration_types_config?.['0']?.oauth2_install_params
      console.log(`Application settings: public bot ${a?.bot_public}, requires code grant ${a?.bot_require_code_grant}, ` +
        `guild install ${a?.integration_types_config && '0' in a.integration_types_config ? 'on' : 'off'}, ` +
        `guild install scopes ${g ? (g.scopes ?? []).join(' ') + ', permissions ' + g.permissions : 'none'}, ` +
        `approximate servers ${a?.approximate_guild_count ?? '?'}`)
    } catch (e2) { console.log('Application settings not readable: ' + e2.message) }
    const who = me ? `Signed in as the bot "${String(me.username).slice(0, 40)}" (${me.id}${app && me.id !== app ? `, not the Orbhoarder application ${app}: the token is from another application` : ''}). ` : ''
    const list = (Array.isArray(servers) ? servers : []).map(s => `"${String(s.name).slice(0, 60)}" (${s.id})`).join(', ')
    const msg = who + `The bot is not in the server ${guild} from worker/wrangler.toml. ` +
      (list ? `It is in: ${list}.` : 'It is in no server yet: use the invite link.')
    summary([`Discord setup: ${msg}`])
    throw new Error(msg)
  }
  const { actions, notes } = planSetup(layout, state)
  const head = `Discord setup ${apply ? '(applying)' : '(plan only, nothing changed)'} for "${state.guild.name}": ${actions.length} change(s)`
  const lines = [`### ${head}`, '', ...actions.map(a => `- ${a.what}`), '', ...notes.map(n => `- _${n}_`)]
  console.log(lines.join('\n'))
  summary(lines)
  if (apply && actions.length) {
    const n = await applySetup(call, actions)
    summary([``, `Applied ${n} of ${actions.length} change(s).`])
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(String(e.message || e)); process.exit(1) })
}
