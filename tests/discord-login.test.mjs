import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickLogin, syncBase, signInHost, discordLoginAvailable, syncArgs } from './.build/discord-login.mjs'

const URL1 = 'https://orbhoarder-login.someone.workers.dev/'

test('sign-in choice', () => {
  assert.equal(pickLogin(undefined, false, false), 'github')
  assert.equal(pickLogin('discord', false, false), 'github')
  assert.equal(pickLogin(undefined, false, true), 'discord')
  assert.equal(pickLogin(undefined, true, true), 'github')
  assert.equal(pickLogin('discord', true, true), 'discord')
  assert.equal(pickLogin('github', false, true), 'github')
  assert.equal(pickLogin('nonsense', false, true), 'discord')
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
  assert.equal(pickLogin(undefined, true, true), 'github')
})
