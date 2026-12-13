import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickLogin, syncBase, signInHost, discordLoginAvailable, syncArgs, withoutSyncState } from './.build/discord-login.mjs'

const URL1 = 'https://orbhoarder-login.someone.workers.dev/'

test('sign-in choice: Discord only (GitHub sign-in removed 13 Dec 2026)', () => {
  assert.equal(pickLogin(), 'discord')
})

test('service URL', () => {
  assert.ok(discordLoginAvailable(URL1))
  assert.ok(!discordLoginAvailable(''))
  assert.ok(!discordLoginAvailable('http://orbhoarder-login.someone.workers.dev/'))
  assert.ok(!discordLoginAvailable('https://x.workers.dev/path'))
  assert.equal(syncBase('discord', URL1), 'https://orbhoarder-login.someone.workers.dev')
  assert.equal(syncBase('github', URL1), '')
  assert.equal(syncBase('discord', ''), '')
  assert.equal(signInHost('discord', URL1), 'orbhoarder-login.someone.workers.dev')
  assert.equal(signInHost('github', URL1), 'github.com')
})

test('SyncServer options keep the Discord sign-in apart from the PoB window', () => {
  assert.deepEqual(syncArgs('github', 'https://login.example.dev/'), [])
  assert.deepEqual(syncArgs('discord', 'https://login.example.dev/'),
    ['--test-base', 'https://login.example.dev', '--session-target', 'PathOfBuilding-Fork/OrbhoarderDiscord'])
  assert.deepEqual(syncArgs('discord', ''), [])
})

test('first private sync: the old sync record is cleared, everything else kept', () => {
  const old = JSON.stringify({ settings: { owner: 'POE-Builds', repo: 'poe-builds', player: 'Me' }, prefs: { autoSync: true }, state: { 'POE-Builds/poe-builds@main:poe1|C:/b': { 'poe1/Me/a.xml': 'abc' } }, buildPath: 'C:/b' })
  const next = JSON.parse(withoutSyncState(old))
  assert.deepEqual(next.state, {})
  assert.deepEqual(next.settings, { owner: 'POE-Builds', repo: 'poe-builds', player: 'Me' })
  assert.deepEqual(next.prefs, { autoSync: true })
  assert.equal(next.buildPath, 'C:/b')
  assert.equal(withoutSyncState(JSON.stringify({ settings: {}, state: {} })), null)
  assert.equal(withoutSyncState(null), null)
  assert.equal(withoutSyncState('not json'), null)
  assert.equal(withoutSyncState('[]'), null)
})
