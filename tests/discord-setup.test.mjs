// Orbhoarder Discord server setup (tools/discord-setup.mjs): the plan for an empty server,
// a finished one, Community on/off, and applying with ids filled in. Discord is faked.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planSetup, applySetup, wantedOverwrites, TYPE, makeClient } from '../tools/discord-setup.mjs'

const layout = JSON.parse(readFileSync(new URL('../discord/server.json', import.meta.url), 'utf8'))
const GUILD = '1581442326834716684'
const BOT = '1581440712896028683'
const FRIENDS = '1581442478987288606'

function emptyServer (features = []) {
  return {
    guild: { id: GUILD, name: 'Orbhoarder', icon: null, features, verification_level: 0, default_message_notifications: 0, explicit_content_filter: 0 },
    roles: [
      { id: GUILD, name: '@everyone' },
      { id: FRIENDS, name: 'Friends' },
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
  for (const w of layout.community.welcome_screen.channels) assert.ok(names.has(w.channel), `welcome channel ${w.channel}`)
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
  assert.ok(!whats.some(w => /role Friends/.test(w)), 'the existing friends role is left as it is')
  assert.ok(whats.includes('Create category Start here'))
  assert.ok(whats.includes('Create #welcome in Start here'))
  assert.ok(whats.includes('Create voice Party in Voice'))
  // existing #general is moved into Community, not made twice
  assert.ok(whats.includes('Update #general: parent_id, topic'))
  assert.ok(!whats.includes('Create #general in Community'))
  assert.ok(whats.includes('Post the welcome message in #welcome'))
  assert.equal(actions.filter(a => a.what.startsWith('AutoMod rule')).length, 3)
  // icon only because the server has none; settings
  const s = actions.find(a => a.what.startsWith('Server settings'))
  assert.deepEqual(s.body.icon, { file: 'main/build/icons/256x256.png' })
  assert.equal(s.body.verification_level, 2)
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
  assert.ok(first.actions.some(a => a.what === 'Welcome screen'))

  // a server that already matches gives no actions
  const state = emptyServer(['COMMUNITY'])
  state.guild = { ...state.guild, icon: 'abc', verification_level: 2, default_message_notifications: 1, explicit_content_filter: 2, description: layout.guild.description }
  state.roles.push({ id: 'm', name: 'Moderators', color: 15105570, hoist: true, mentionable: false }, { id: 't', name: 'Testers', color: 3447003, hoist: false, mentionable: true })
  state.channels = []
  const ctx = { guildId: GUILD, botId: BOT, roleIds: { friends: FRIENDS, moderators: 'm', testers: 't' } }
  let id = 100
  for (const cat of layout.categories) {
    const catId = String(id++)
    state.channels.push({ id: catId, name: cat.name, type: TYPE.category, permission_overwrites: [] })
    for (const ch of cat.channels) {
      const cid = String(id++)
      state.channels.push({ id: cid, name: ch.name, type: TYPE[ch.type ?? 'text'], parent_id: catId, topic: ch.topic, permission_overwrites: wantedOverwrites(ch, ctx) })
      if (ch.post) state.botMessages[cid] = [{ id: 'msg' + cid, content: layout.posts[ch.post] }]
    }
  }
  const idOf = n => state.channels.find(c => c.name === n).id
  state.guild.rules_channel_id = idOf('rules')
  state.guild.public_updates_channel_id = idOf('announcements')
  state.welcomeScreen = {
    description: layout.community.welcome_screen.description,
    welcome_channels: layout.community.welcome_screen.channels.map(w => ({ channel_id: idOf(w.channel), description: w.description, emoji_name: w.emoji }))
  }
  state.automod = layout.automod.map(r => ({ name: r.name, trigger_type: r.trigger_type }))
  const again = planSetup(layout, state)
  assert.deepEqual(again.actions.map(a => a.what), [])

  // a changed post text is edited in place, not posted again
  state.botMessages[idOf('rules')] = [{ id: 'old', content: 'old rules' }]
  const edit = planSetup(layout, state).actions
  assert.deepEqual(edit.map(a => [a.method, a.path]), [['PATCH', `/channels/${idOf('rules')}/messages/old`]])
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
