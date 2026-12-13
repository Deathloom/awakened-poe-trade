// Deathloom fork: Orbhoarder installs an update only when it carries Gerhard's signature.
//
// The installer isn't Authenticode-signed, so electron-updater on its own only checks the
// sha512 that the same GitHub release lists, which anyone who can publish a release could
// change. The Release workflow signs "orb-update-v1|<version>|<sha512 of the installer>"
// with an Ed25519 key (Actions secret UPDATE_SIGNING_KEY, kept by Gerhard) and uploads it as
// <installer>.sig; the app checks it against the public key below before installing.
// Pure Node (no Electron), tested in tests/update-signature.test.mjs.
import * as crypto from 'crypto'
import * as fs from 'fs'

// Ed25519 public key, SPKI DER as base64 (Gerhard's, 13 Dec 2026). Empty: not set up, updates install unchecked
// (as before). Once set, an update without a valid signature is refused.
export const UPDATE_PUBLIC_KEY = 'MCowBQYDK2VwAyEAJuy+3UDzNH6F+h7DjZvARITlyulEopfEytMv90m0zzE='

export function updateMessage (version: string, sha512Hex: string): Buffer {
  return Buffer.from(`orb-update-v1|${version}|${sha512Hex.toLowerCase()}`)
}

export function signatureFileName (version: string): string {
  return `Orbhoarder-Setup-${version}.exe.sig`
}

export function signatureUrl (version: string): string {
  if (!/^\d+\.\d+\.\d+(?:-beta\.\d+)?$/.test(version)) throw new Error('Bad version')
  return `https://github.com/Deathloom/awakened-poe-trade/releases/download/v${version}/${signatureFileName(version)}`
}

export function publicKeyFrom (spkiB64: string): crypto.KeyObject {
  const key = crypto.createPublicKey({ key: Buffer.from(spkiB64, 'base64'), format: 'der', type: 'spki' })
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Update key is not Ed25519')
  return key
}

export function verifyUpdate (spkiB64: string, version: string, sha512Hex: string, signatureB64: string): boolean {
  try {
    const sig = Buffer.from(signatureB64.trim(), 'base64')
    if (sig.length !== 64) return false
    return crypto.verify(null, updateMessage(version, sha512Hex), publicKeyFrom(spkiB64), sig)
  } catch {
    return false
  }
}

export function signUpdate (privateKeyPem: string, version: string, sha512Hex: string): string {
  const key = crypto.createPrivateKey(privateKeyPem)
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Signing key is not Ed25519')
  return crypto.sign(null, updateMessage(version, sha512Hex), key).toString('base64')
}

export async function fileSha512 (file: string): Promise<string> {
  const h = crypto.createHash('sha512')
  for await (const chunk of fs.createReadStream(file)) h.update(chunk as Buffer)
  return h.digest('hex')
}
