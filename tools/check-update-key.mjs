// Deathloom fork: checks that the Release workflow's signing key matches the public key the app
// ships (UPDATE_PUBLIC_KEY in main/src/update-signature.ts), before anything is built.
// Usage: node tools/check-update-key.mjs   (key in the environment variable UPDATE_SIGNING_KEY)
// Prints only whether they match: the private key is never written to disk or printed.
import * as crypto from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readSigningKey } from './update-key.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const src = fs.readFileSync(path.join(here, '..', 'main', 'src', 'update-signature.ts'), 'utf8')
const pub = /UPDATE_PUBLIC_KEY = '([^']*)'/.exec(src)?.[1] ?? ''

const fail = (why) => { console.log(`::error::Update signing key check failed: ${why}`); process.exit(1) }

if (!pub) {
  console.log('The app has no update public key yet: nothing to check')
  process.exit(0)
}
let key
try {
  key = readSigningKey(process.env.UPDATE_SIGNING_KEY)
} catch (e) {
  fail(e.message)
}
const publicKey = crypto.createPublicKey({ key: Buffer.from(pub, 'base64'), format: 'der', type: 'spki' })
const msg = Buffer.from('orb-update-key-check|' + crypto.randomBytes(16).toString('hex'))
if (!crypto.verify(null, msg, publicKey, crypto.sign(null, msg, key))) {
  fail('UPDATE_SIGNING_KEY is not the private half of the app\'s public key. Check the secret in the "release" environment.')
}
console.log('Update signing key matches the app\'s public key')
