// Deathloom fork: signs a built installer for the app's update check (main/src/update-signature.ts).
// Used by the Release workflow: node tools/sign-update.mjs <installer.exe> <version>
// The Ed25519 private key (PEM) comes from the environment variable UPDATE_SIGNING_KEY; it is
// never written to disk or printed.
import * as crypto from 'node:crypto'
import * as fs from 'node:fs'

const [file, version] = process.argv.slice(2)
const pem = process.env.UPDATE_SIGNING_KEY
if (!file || !version) { console.error('usage: sign-update.mjs <installer.exe> <version>'); process.exit(2) }
if (!pem) { console.error('UPDATE_SIGNING_KEY not set'); process.exit(2) }
const key = crypto.createPrivateKey(pem)
if (key.asymmetricKeyType !== 'ed25519') { console.error('UPDATE_SIGNING_KEY is not an Ed25519 key'); process.exit(2) }
const sha = crypto.createHash('sha512').update(fs.readFileSync(file)).digest('hex')
const sig = crypto.sign(null, Buffer.from(`orb-update-v1|${version}|${sha}`), key).toString('base64')
fs.writeFileSync(file + '.sig', sig + '\n')
console.log(`signed ${file} (sha512 ${sha.slice(0, 16)}…)`)
