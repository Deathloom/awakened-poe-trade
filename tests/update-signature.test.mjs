// Updates install only with Gerhard's signature (main/src/update-signature.ts, tools/sign-update.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as crypto from 'node:crypto'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as u from './.build/update-signature.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

test('update signature: Release tool signs, app verifies; bound to version and file', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
  const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orb-sig-'))
  const exe = path.join(dir, 'Orbhoarder-Setup-1.2.3.exe')
  fs.writeFileSync(exe, crypto.randomBytes(100_000))
  const out = execFileSync(process.execPath, [path.join(here, '..', 'tools', 'sign-update.mjs'), exe, '1.2.3'], { env: { ...process.env, UPDATE_SIGNING_KEY: pem } }).toString()
  assert.ok(!out.includes('PRIVATE KEY'))
  const sig = fs.readFileSync(exe + '.sig', 'utf8')
  const sha = await u.fileSha512(exe)
  assert.equal(u.verifyUpdate(pub, '1.2.3', sha, sig), true)
  assert.equal(u.verifyUpdate(pub, '1.2.4', sha, sig), false) // other version
  assert.equal(u.verifyUpdate(pub, '1.2.3', sha.replace(/^./, c => c === 'a' ? 'b' : 'a'), sig), false) // other file
  const other = crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
  assert.equal(u.verifyUpdate(other, '1.2.3', sha, sig), false) // other key
  assert.equal(u.verifyUpdate(pub, '1.2.3', sha, 'not a signature'), false)
  assert.equal(u.verifyUpdate(pub, '1.2.3', sha, u.signUpdate(pem, '1.2.3', sha)), true)
  // no key in the environment: the tool refuses
  assert.throws(() => execFileSync(process.execPath, [path.join(here, '..', 'tools', 'sign-update.mjs'), exe, '1.2.3'], { env: { PATH: process.env.PATH }, stdio: 'pipe' }))
  fs.rmSync(dir, { recursive: true, force: true })
})

test('update signature: where the app looks for it', () => {
  assert.equal(u.signatureUrl('1.0.110-beta.4'), 'https://github.com/Deathloom/awakened-poe-trade/releases/download/v1.0.110-beta.4/Orbhoarder-Setup-1.0.110-beta.4.exe.sig')
  assert.throws(() => u.signatureUrl('../evil'))
  assert.equal(typeof u.UPDATE_PUBLIC_KEY, 'string')
})
