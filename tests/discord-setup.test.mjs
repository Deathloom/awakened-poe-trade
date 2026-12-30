// Orbhoarder Discord server setup (tools/discord-setup.mjs): the plan for an empty server,
// a finished one, Community on/off, and applying with ids filled in. Discord is faked.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planSetup, applySetup, wantedOverwrites, TYPE, makeClient, permBits, PERM } from '../tools/discord-setup.mjs'

const layout = JSON.parse(readFileSync(new URL('../discord/server.json', import.meta.url), 'utf8'))
const GUILD = '1581442326834716684'
const BOT = '1581440712896028683'
const FRIENDS = '1581442478987288606'

function emptyServer (features = []) {
  return {
    guild: { id: GUILD, name: 'Orbhoarder', icon: null, features, verification_level: 0, default_message_notifications: 0, explicit_content_filter: 0 },
    roles: [
      { id: GUILD, name: '@everyone', permissions: String((1n << 0n) | (1n << 10n) | (1n << 11n) | (1n << 14n) | (1n << 15n) | (1n << 17n)) },
      { id: FRIENDS, name: 'Friends', permissions: '0' },
      { id: '900', name: 'Orbhoarder', managed: true }
    ],
    channels: [
      { id: '10', name: 'Text Channels', type: TYPE.category },
      { id: '11', name: 'general', type: TYPE.text, parent_id: '10', permission_overwrites: [] }
    ],
    automod: [],
    botId: BOT,
    botMessages: {}
  }
}

test('layout file is complete and self-consistent', () => {
  const names = new Set()
  for (const cat of layout.categories) {
    for (const ch of cat.channels) {
      assert.ok(!names.has(ch.name.toLowerCase()), `duplicate channel ${ch.name}`)
      names.add(ch.name.toLowerCase())
      if (ch.post) assert.ok(layout.posts[ch.post], `post ${ch.post} missing`)
      if (ch.topic) assert.ok(ch.topic.length <= 1024)
      for (const k of ch.private_to ?? []) assert.ok(layout.roles.some(r => r.key === k), `role ${k} missing`)
    }
  }
  for (const p of Object.values(layout.posts)) assert.ok(p.length <= 2000, 'Discord message limit')
  for (const w of layout.community.welcome_screen?.channels ?? []) assert.ok(names.has(w.channel), `welcome channel ${w.channel}`)
  assert.ok(names.has(layout.community.rules_channel) && names.has(layout.community.updates_channel))
  assert.ok(layout.roles.find(r => r.key === 'friends').id === FRIENDS)
  // nothing in the layout can ping everyone
  assert.ok(!JSON.stringify(layout).includes('@everyone'))
})

test('empty server: creates roles, categories, channels, posts and AutoMod; deletes nothing', () => {
  const { actions, notes } = planSetup(layout, emptyServer())
  assert.ok(actions.every(a => a.method !== 'DELETE'))
  const whats = actions.map(a => a.what)
  assert.ok(whats.includes('Create role Moderators'))
  assert.ok(whats.includes('Create role Testers'))
  assert.ok(!whats.some(w => /(Create|Update) role Friends/.test(w)), 'the existing friends role keeps its name')
  assert.ok(whats.includes('Role Friends: allow EMBED_LINKS, ATTACH_FILES'))
  // @everyone only loses permissions, and keeps view and send
  const ev = actions.find(a => a.what.startsWith('@everyone: remove'))
  assert.equal(ev.what, '@everyone: remove CREATE_INSTANT_INVITE, MENTION_EVERYONE, EMBED_LINKS, ATTACH_FILES')
  assert.equal(BigInt(ev.body.permissions), (1n << 10n) | (1n << 11n))
  assert.ok(whats.includes('Create category Start here'))
  assert.ok(whats.includes('Create #welcome in Start here'))
  assert.ok(whats.includes('Create voice Party in Voice'))
  // existing #general is moved into Community, not made twice
  assert.ok(whats.includes('Update #general: parent_id, topic, rate_limit_per_user'))
  assert.ok(!whats.includes('Create #general in Community'))
  assert.ok(whats.includes('Post the welcome message in #welcome'))
  assert.equal(actions.filter(a => a.what.startsWith('AutoMod rule')).length, layout.automod.length)
  // every AutoMod rule also alerts #mod-log, which is made earlier in the same run
  const am = actions.filter(a => a.what.startsWith('AutoMod rule'))
  assert.ok(am.every(a => a.body.actions.some(x => x.type === 2 && x.metadata.channel_id === 'new:channel:mod-log')))
  assert.ok(whats.indexOf('Create #mod-log in Staff') < whats.indexOf(am[0].what))
  assert.equal(am.find(a => a.body.trigger_type === 6).optional, true)
  assert.equal(actions.find(a => a.what === 'Create #trade in Community').body.rate_limit_per_user, 30)
  // icon only because the server has none; settings
  const s = actions.find(a => a.what.startsWith('Server settings'))
  assert.deepEqual(s.body.icon, { file: 'main/build/icons/256x256.png' })
  assert.equal(s.body.verification_level, 3)
  assert.equal(s.body.name, undefined, 'same name: not renamed')
  // Community-only parts wait
  assert.ok(notes.some(n => /#bugs .* waits for Community/.test(n)))
  assert.ok(notes.some(n => /Community is off/.test(n)))
  assert.ok(notes.some(n => n === 'Kept, not in the layout: category Text Channels'))
  // announcements is a plain text channel until Community
  assert.equal(actions.find(a => a.what === 'Create #announcements in Start here').body.type, TYPE.text)
})

test('read-only and private channels get the right overwrites', () => {
  const ctx = { guildId: GUILD, botId: BOT, roleIds: { moderators: 'm', testers: 't' } }
  const ro = wantedOverwrites({ readonly: true }, ctx)
  const everyone = ro.find(o => o.id === GUILD)
  assert.equal(BigInt(everyone.deny) & (1n << 11n), 1n << 11n, '@everyone cannot send')
  assert.equal(BigInt(everyone.deny) & (1n << 10n), 0n, '@everyone can still read')
  assert.ok(ro.some(o => o.id === BOT && o.type === 1 && (BigInt(o.allow) & (1n << 11n))))
  const priv = wantedOverwrites({ private_to: ['testers', 'moderators'] }, ctx)
  assert.equal(BigInt(priv.find(o => o.id === GUILD).deny), 1n << 10n)
  assert.ok(priv.some(o => o.id === 't') && priv.some(o => o.id === 'm'))
  assert.deepEqual(wantedOverwrites({}, ctx), [])
})

test('applying fills in the ids of what it made', async () => {
  const { actions } = planSetup(layout, emptyServer())
  const calls = []
  let n = 0
  const call = async (method, path, body) => {
    calls.push({ method, path, body })
    return method === 'POST' ? { id: String(5000 + n++) } : {}
  }
  const done = await applySetup(call, actions, () => {}, () => Buffer.from('png'))
  assert.equal(done, actions.length)
  assert.ok(calls.every(c => !JSON.stringify(c).includes('new:')), 'no placeholder reaches Discord')
  const icon = calls.find(c => c.body?.icon)
  assert.equal(icon.body.icon, 'data:image/png;base64,cG5n')
  const welcome = calls.find(c => c.body?.name === 'welcome')
  const startHere = calls.findIndex(c => c.body?.name === 'Start here')
  assert.ok(startHere >= 0 && welcome.body.parent_id === String(5000 + calls.slice(0, startHere).filter(c => c.method === 'POST').length))
})

test('a set-up server with Community on: only Community extras, then nothing', () => {
  const first = planSetup(layout, emptyServer(['COMMUNITY']))
  assert.ok(first.actions.some(a => a.what === 'Create #bugs in Orbhoarder' && a.body.type === TYPE.forum))
  assert.equal(first.actions.find(a => a.what === 'Create #announcements in Start here').body.type, TYPE.announcement)
  assert.ok(first.actions.some(a => a.what.startsWith('Community settings')))
  assert.ok(!first.actions.some(a => a.what === 'Welcome screen'), 'Onboarding replaces the welcome screen')
  assert.equal(first.actions.find(a => a.what.startsWith('Community settings')).optional, true)

  // a server that already matches gives no actions
  const state = emptyServer(['COMMUNITY'])
  state.guild = { ...state.guild, icon: 'abc', verification_level: 3, default_message_notifications: 1, explicit_content_filter: 2, description: layout.guild.description }
  state.roles[0].permissions = String(1n << 10n)
  const permsOf = k => permBits(layout.roles.find(r => r.key === k).add_permissions).toString()
  state.roles[1].permissions = permsOf('friends')
  state.roles.push({ id: 'm', name: 'Moderators', color: 15105570, hoist: true, mentionable: false, permissions: permsOf('moderators') }, { id: 't', name: 'Testers', color: 3447003, hoist: false, mentionable: true, permissions: permsOf('testers') })
  state.roles.push({ id: 'l100', name: 'Level 100 club', color: 15844367, hoist: false, mentionable: false, permissions: '0' }, { id: 'm1k', name: '1,000 maps club', color: 10181046, hoist: false, mentionable: false, permissions: '0' })
  state.channels = []
  const ctx = { guildId: GUILD, botId: BOT, roleIds: { friends: FRIENDS, moderators: 'm', testers: 't' } }
  let id = 100
  for (const cat of layout.categories) {
    const catId = String(id++)
    state.channels.push({ id: catId, name: cat.name, type: TYPE.category, permission_overwrites: [] })
    for (const ch of cat.channels) {
      const cid = String(id++)
      state.channels.push({ id: cid, name: ch.name, type: TYPE[ch.type ?? 'text'], parent_id: catId, topic: ch.topic, rate_limit_per_user: ch.slowmode ?? 0, permission_overwrites: wantedOverwrites(ch, ctx), available_tags: (ch.tags ?? []).map((t, i) => ({ id: `tag${cid}-${i}`, name: typeof t === 'string' ? t : t.name, moderated: typeof t === 'object' && t.moderated === true })), default_reaction_emoji: ch.default_reaction ? { emoji_id: null, emoji_name: ch.default_reaction } : null })
      if (ch.post) state.botMessages[cid] = [{ id: 'msg' + cid, content: layout.posts[ch.post] }]
    }
  }
  const idOf = n => state.channels.find(c => c.name === n).id
  state.guild.rules_channel_id = idOf('rules')
  state.guild.public_updates_channel_id = idOf('mod-log')
  state.guild.safety_alerts_channel_id = idOf('mod-log')
  const modLog = idOf('mod-log')
  state.automod = layout.automod.map(r => {
    const meta = {}
    for (const k of ['regex_patterns', 'keyword_filter', 'presets', 'mention_total_limit']) if (r[k] !== undefined) meta[k] = r[k]
    if (r.mention_total_limit) meta.mention_raid_protection_enabled = true
    const actions = r.trigger_type === 6 ? [{ type: 4 }] : [{ type: 1 }]
    actions.push({ type: 2, metadata: { channel_id: modLog } })
    if (r.timeout_seconds && r.trigger_type !== 6) actions.push({ type: 3, metadata: { duration_seconds: r.timeout_seconds } })
    return { id: 'am-' + r.name, name: r.name, trigger_type: r.trigger_type, trigger_metadata: meta, actions, exempt_roles: ['m'], enabled: true }
  })
  const again = planSetup(layout, state)
  assert.deepEqual(again.actions.map(a => a.what), [])

  // a changed post text is edited in place, not posted again
  state.botMessages[idOf('rules')] = [{ id: 'old', content: 'old rules' }]
  const edit = planSetup(layout, state).actions
  assert.deepEqual(edit.map(a => [a.method, a.path]), [['PATCH', `/channels/${idOf('rules')}/messages/old`]])

  // 30 Dec 2026: #build-showcase gets 🔥 as its default reaction, on create and on update
  assert.deepEqual(first.actions.find(a => a.what === 'Create #build-showcase in Community')?.body.default_reaction_emoji, { emoji_id: null, emoji_name: '🔥' })
  state.channels.find(c => c.name === 'build-showcase').default_reaction_emoji = null
  const fix = planSetup(layout, state).actions.find(a => a.path === `/channels/${idOf('build-showcase')}`)
  assert.deepEqual(fix?.body.default_reaction_emoji, { emoji_id: null, emoji_name: '🔥' })
})

test('client waits on rate limits and hides ids in errors', async () => {
  let n = 0
  const doFetch = async () => {
    n++
    if (n === 1) return new Response(JSON.stringify({ retry_after: 0.01 }), { status: 429 })
    if (n === 2) return new Response('{"id":"1"}')
    return new Response('{"message":"Missing Permissions"}', { status: 403 })
  }
  const call = makeClient('tok', doFetch)
  assert.deepEqual(await call('GET', '/users/@me'), { id: '1' })
  await assert.rejects(call('POST', `/guilds/${GUILD}/roles`, {}), e => e.status === 403 && !e.message.includes(GUILD) && !e.message.includes('tok'))
})

test('an existing AutoMod rule without the mod-log alert is updated, not made twice', () => {
  const state = emptyServer()
  state.channels.push({ id: '77', name: 'mod-log', type: TYPE.text, permission_overwrites: [] })
  state.automod = [{ id: 'r1', name: 'Orbhoarder: invite links', trigger_type: 1, trigger_metadata: { regex_patterns: layout.automod[2].regex_patterns }, actions: [{ type: 1 }], exempt_roles: [], enabled: true }]
  const { actions } = planSetup(layout, state)
  const up = actions.find(a => a.what === 'Update AutoMod rule: Orbhoarder: invite links')
  assert.equal(up.method, 'PATCH')
  assert.ok(up.path.endsWith('/auto-moderation/rules/r1'))
  assert.ok(up.body.actions.some(a => a.type === 2 && a.metadata.channel_id === '77'))
  assert.ok(!actions.some(a => a.what === 'AutoMod rule: Orbhoarder: invite links'))
})

test('unknown permission names in the layout are refused', () => {
  assert.throws(() => permBits(['ADMINISTRATOR']), /Unknown permission ADMINISTRATOR/)
  assert.equal(permBits(['EMBED_LINKS']), PERM.EMBED_LINKS)
})

test('a bot trimmed to basic rights (AutoMod unreadable) plans no AutoMod changes and says so', () => {
  const state = { ...emptyServer(), automod: null }
  const { actions, notes } = planSetup(layout, state)
  assert.ok(!actions.some(a => a.path.includes('auto-moderation')))
  assert.ok(notes.some(n => n.startsWith('AutoMod not checked')))
})

test('the welcome post shows the repo link with its preview and hides the plain release card', () => {
  const w = layout.posts.welcome
  assert.match(w, /<https:\/\/github\.com\/Deathloom\/awakened-poe-trade\/releases\/latest>/)
  assert.match(w, /(^|\s)https:\/\/github\.com\/Deathloom\/awakened-poe-trade(\s|$)/)
})

test('forum tags: made with the forum, missing ones added later, none removed', () => {
  const first = planSetup(layout, emptyServer(['COMMUNITY']))
  const bugs = first.actions.find(a => a.what === 'Create #bugs in Orbhoarder')
  assert.deepEqual(bugs.body.available_tags.map(t => t.name), ['Send to GitHub', 'On GitHub'])
  assert.ok(first.actions.some(a => a.what === 'Create #milestones in Community'))
  assert.ok(first.actions.some(a => a.what === 'Create role Level 100 club'))
  const state = emptyServer(['COMMUNITY'])
  state.channels.push({ id: 'cat', name: 'Orbhoarder', type: TYPE.category, permission_overwrites: [] },
    { id: 'b', name: 'bugs', type: TYPE.forum, parent_id: 'cat', topic: layout.categories.find(c => c.name === 'Orbhoarder').channels.find(c => c.name === 'bugs').topic, rate_limit_per_user: 0, permission_overwrites: [], available_tags: [{ id: 'x', name: 'Fixed' }, { id: 'y', name: 'send to github' }] })
  const upd = planSetup(layout, state).actions.find(a => a.path === '/channels/b')
  assert.deepEqual(upd.body.available_tags.map(t => t.name), ['Fixed', 'send to github', 'On GitHub'])
  assert.equal(upd.body.available_tags[0].id, 'x')
  // code review 30 Dec: the #bugs tags are moderated (only moderators may apply them)
  assert.deepEqual(upd.body.available_tags.map(t => !!t.moderated), [false, true, true])
  assert.ok(bugs.body.available_tags.every(t => t.moderated === true))
})
