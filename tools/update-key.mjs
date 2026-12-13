// Deathloom fork: reads the update signing key (Ed25519) from the UPDATE_SIGNING_KEY secret.
// Takes the PEM file as pasted (Windows line ends and spaces are fine), or its base64 body alone.
import * as crypto from 'node:crypto'

export function readSigningKey (text) {
  if (!text || !String(text).trim()) throw new Error('UPDATE_SIGNING_KEY is not set')
  const t = String(text).replace(/\r/g, '').trim()
  let key
  try {
    key = t.includes('-----BEGIN')
      ? crypto.createPrivateKey(t)
      : crypto.createPrivateKey({ key: Buffer.from(t.replace(/\s+/g, ''), 'base64'), format: 'der', type: 'pkcs8' })
  } catch {
    throw new Error('UPDATE_SIGNING_KEY is not a private key (it needs the whole orb-update.pem file)')
  }
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('UPDATE_SIGNING_KEY is not an Ed25519 key')
  return key
}
