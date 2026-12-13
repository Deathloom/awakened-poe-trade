// Private build sharing: encryption on the player's PC (main/src/pob/vault-crypto.ts)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as c from './.build/vault-crypto.mjs'

const A = 'a_' + 'A'.repeat(26)
const B = 'a_' + 'B'.repeat(26)

test('files: round trip; bound to account, id and key version; tampering fails', () => {
  const k = c.newKeys()
  assert.ok(c.validKeys(k))
  const id = c.objectId(k, 'poe1', 'RF Jugg.xml')
  assert.equal(id, c.objectId(k, 'poe1', 'RF Jugg.xml'))
  assert.notEqual(id, c.objectId(k, 'poe2', 'RF Jugg.xml'))
  assert.notEqual(id, c.objectId(c.newKeys(), 'poe1', 'RF Jugg.xml'))
  const plain = Buffer.from('<PathOfBuilding>' + 'x'.repeat(5000) + '</PathOfBuilding>')
  const enc = c.encryptFile(k.vaultKeys, 0, A, id, plain)
  assert.ok(enc.length < plain.length) // gzipped first
  assert.ok(!enc.includes(Buffer.from('PathOfBuilding')))
  assert.deepEqual(c.decryptFile(k.vaultKeys, 0, A, id, enc), plain)
  assert.throws(() => c.decryptFile(k.vaultKeys, 0, B, id, enc))
  assert.throws(() => c.decryptFile(k.vaultKeys, 0, A, 'other', enc))
  const bad = Buffer.from(enc); bad[20] ^= 1
  assert.throws(() => c.decryptFile(k.vaultKeys, 0, A, id, bad))
  const meta = { root: 'poe1', path: 'RF Jugg.xml', sha: c.gitBlobSha(plain), size: plain.length }
  assert.deepEqual(c.decryptMeta(k.vaultKeys, 0, A, id, c.encryptMeta(k.vaultKeys, 0, A, id, meta)), meta)
  // git's blob sha, as PoB compares
  assert.equal(c.gitBlobSha(Buffer.from('hello\n')), 'ce013625030ba8dba906f756967f9e9ca394464a')
})

test('key change: new files use the new key, old files still open', () => {
  const k = c.newKeys()
  const old = c.encryptFile(k.vaultKeys, 0, A, 'i', Buffer.from('old'))
  const k2 = c.rotateVaultKey(k)
  assert.equal(k2.keyVersion, 1)
  assert.equal(c.decryptFile(k2.vaultKeys, 0, A, 'i', old).toString(), 'old')
  assert.throws(() => c.decryptFile({ 1: k2.vaultKeys[1] }, 0, A, 'i', old))
})

test('approvals and notes are sealed to one person', () => {
  const owner = c.newKeys()
  const friend = c.newKeys()
  const other = c.newKeys()
  const g = c.sealGrant(friend.publicKey, A, B, { k: owner.vaultKeys[0], kv: 0, name: 'Goblin' })
  assert.deepEqual(c.openGrant(friend, A, B, g), { k: owner.vaultKeys[0], kv: 0, name: 'Goblin' })
  assert.throws(() => c.openGrant(other, A, B, g))
  assert.throws(() => c.openGrant(friend, B, A, g)) // context bound
  const n = c.sealNote(owner.publicKey, A, B, friend.publicKey, { name: 'Bob', message: 'hi' })
  assert.deepEqual(c.openNote(owner, A, B, friend.publicKey, n), { name: 'Bob', message: 'hi' })
  assert.throws(() => c.openNote(friend, A, B, friend.publicKey, n))
  assert.throws(() => c.openNote(owner, A, B, other.publicKey, n)) // bound to the asker's key
  assert.match(c.keyCheck(friend.publicKey), /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/)
  assert.notEqual(c.keyCheck(friend.publicKey), c.keyCheck(other.publicKey))
  assert.equal(c.decryptForSelf(owner, c.encryptForSelf(owner, 'note')), 'note')
})

test('post-quantum: hybrid key and seal (X25519 + ML-KEM-768); both halves count', () => {
  assert.ok(c.postQuantumAvailable())
  const owner = c.newKeys()
  const friend = c.newKeys()
  assert.equal(friend.publicKey.length, c.PUBLIC_KEY_CHARS)
  const sealed = c.sealGrant(friend.publicKey, A, B, { k: owner.vaultKeys[0], kv: 0, name: 'G' })
  assert.equal(sealed[0], 2)
  // header: version, ephemeral X25519, ML-KEM-768 ciphertext
  assert.ok(sealed.length > 1 + 32 + 1088 + 28)
  // a flipped bit in the ML-KEM ciphertext or the X25519 key breaks it (implicit rejection)
  for (const at of [1 + 5, 1 + 32 + 100]) {
    const bad = Buffer.from(sealed); bad[at] ^= 1
    assert.throws(() => c.openGrant(friend, A, B, bad))
  }
  // a friend's key with someone else's ML-KEM half can't be opened by the friend
  const other = c.newKeys()
  const mixed = Buffer.concat([Buffer.from(friend.publicKey, 'base64url').subarray(0, 32), Buffer.from(other.publicKey, 'base64url').subarray(32)]).toString('base64url')
  assert.throws(() => c.openGrant(friend, A, B, c.sealGrant(mixed, A, B, { k: 'x', kv: 0, name: 'G' })))
  // old X25519-only keys are refused
  assert.throws(() => c.sealTo('A'.repeat(43), Buffer.from('x'), 'ctx'), /update Orbhoarder/)
  assert.ok(!c.validKeys({ ...owner, v: 1 }))
})

test('recovery code backs the keys up and only that code restores them', () => {
  const code = c.newRecoveryCode()
  assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/)
  assert.equal(c.normaliseRecoveryCode(code.toLowerCase().replace(/-/g, ' ')), code)
  assert.equal(c.normaliseRecoveryCode('ABCD'), null)
  const k = c.newKeys()
  const key = c.recoveryKey(code, A)
  const backup = c.backupKeys(key, A, k)
  assert.deepEqual(c.restoreKeys(c.recoveryKey(code, A), A, backup), k)
  assert.throws(() => c.restoreKeys(c.recoveryKey(c.newRecoveryCode(), A), A, backup), /does not match/)
  assert.throws(() => c.restoreKeys(c.recoveryKey(code, B), B, backup), /does not match/)
})
