// Deathloom fork: encryption for private build sharing (pure Node, no Electron; tested in
// tests/vault-crypto.test.mjs).
//
// Every build is encrypted on the player's PC before it leaves, so the login service (and
// whoever runs it) only ever stores ciphertext:
//   - each player has a hybrid identity key pair (X25519 + ML-KEM-768, post-quantum) and a
//     vault key (AES-256-GCM, versioned)
//   - files and their names are encrypted with the vault key; the server sees an opaque id
//   - approving a friend seals the vault key to the friend's public key
//   - access-request notes are sealed to the owner's public key
//   - a recovery code (shown once) encrypts a backup of the keys for a new PC
import * as crypto from 'crypto'
import * as zlib from 'zlib'

export interface VaultKeys {
  v: 2
  // X25519 identity: private key as PKCS#8 DER (base64)
  privateKey: string
  // ML-KEM-768 (FIPS 203) identity: private key as PKCS#8 DER (base64, seed form)
  pqPrivateKey: string
  // the public key others seal to: base64url of X25519 raw (32 bytes) + ML-KEM-768 SPKI DER (1206)
  publicKey: string
  // HMAC key for file ids (owner only: never shared)
  idKey: string
  // vault keys by version (base64), and the one new files use
  vaultKeys: Record<string, string>
  keyVersion: number
}

export interface FileMeta {
  // where the file sits in PoB's sync, without the player folder: <root>/<player>/<path>
  root: string
  path: string
  // PoB compares git blob shas of the plain file
  sha: string
  size: number
}

const b64url = (b: Buffer | Uint8Array) => Buffer.from(b).toString('base64url')
const unb64url = (s: string) => Buffer.from(s, 'base64url')

// ---- keys ------------------------------------------------------------------

// Electron 45's Node (24.x) has ML-KEM in its crypto module; older Node doesn't
export function postQuantumAvailable (): boolean {
  try {
    crypto.generateKeyPairSync('ml-kem-768' as any)
    return typeof (crypto as any).encapsulate === 'function'
  } catch {
    return false
  }
}

const X_LEN = 32
const PQ_SPKI_LEN = 1206
const PQ_CT_LEN = 1088
export const PUBLIC_KEY_CHARS = Math.ceil((X_LEN + PQ_SPKI_LEN) * 4 / 3) // 1651
const PUBLIC_KEY_RE = new RegExp(`^[A-Za-z0-9_-]{${PUBLIC_KEY_CHARS}}$`)

export function newKeys (): VaultKeys {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519')
  const pq = crypto.generateKeyPairSync('ml-kem-768' as any) as unknown as crypto.KeyPairKeyObjectResult
  const pqSpki = pq.publicKey.export({ type: 'spki', format: 'der' })
  if (pqSpki.length !== PQ_SPKI_LEN) throw new Error('Unexpected ML-KEM key size')
  return {
    v: 2,
    privateKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    pqPrivateKey: pq.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    publicKey: b64url(Buffer.concat([unb64url(rawPublic(publicKey)), pqSpki])),
    idKey: crypto.randomBytes(32).toString('base64'),
    vaultKeys: { 0: crypto.randomBytes(32).toString('base64') },
    keyVersion: 0
  }
}

export function validKeys (k: unknown): k is VaultKeys {
  const o = k as VaultKeys
  return Boolean(o) && o.v === 2 && typeof o.privateKey === 'string' && typeof o.pqPrivateKey === 'string' &&
    typeof o.publicKey === 'string' && PUBLIC_KEY_RE.test(o.publicKey) &&
    typeof o.idKey === 'string' && typeof o.vaultKeys === 'object' && o.vaultKeys !== null &&
    Number.isInteger(o.keyVersion) && typeof o.vaultKeys[o.keyVersion] === 'string'
}

// a new vault key (after taking someone's access away); older keys stay to read older files
export function rotateVaultKey (k: VaultKeys): VaultKeys {
  const next = Math.max(...Object.keys(k.vaultKeys).map(Number)) + 1
  return { ...k, vaultKeys: { ...k.vaultKeys, [next]: crypto.randomBytes(32).toString('base64') }, keyVersion: next }
}

function rawPublic (key: crypto.KeyObject): string {
  const jwk = key.export({ format: 'jwk' }) as { x: string }
  return jwk.x
}

function publicFromRaw (raw: string): crypto.KeyObject {
  if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) throw new Error('Bad public key')
  return crypto.createPublicKey({ key: { kty: 'OKP', crv: 'X25519', x: raw }, format: 'jwk' })
}

// a hybrid public key: its X25519 and ML-KEM-768 parts
function splitPublic (pub: string): { x: crypto.KeyObject, pq: crypto.KeyObject } {
  if (!PUBLIC_KEY_RE.test(pub)) throw new Error('Bad public key (update Orbhoarder)')
  const raw = unb64url(pub)
  if (raw.length !== X_LEN + PQ_SPKI_LEN) throw new Error('Bad public key')
  const pq = crypto.createPublicKey({ key: raw.subarray(X_LEN), format: 'der', type: 'spki' })
  if (pq.asymmetricKeyType !== ('ml-kem-768' as any)) throw new Error('Bad public key')
  return { x: publicFromRaw(b64url(raw.subarray(0, X_LEN))), pq }
}

function privateFrom (k: VaultKeys): crypto.KeyObject {
  return crypto.createPrivateKey({ key: Buffer.from(k.privateKey, 'base64'), format: 'der', type: 'pkcs8' })
}

function pqPrivateFrom (k: VaultKeys): crypto.KeyObject {
  return crypto.createPrivateKey({ key: Buffer.from(k.pqPrivateKey, 'base64'), format: 'der', type: 'pkcs8' })
}

// ---- file ids ----------------------------------------------------------------

// the same path always gives the same id for its owner; nobody else can tell what it is
export function objectId (k: VaultKeys, root: string, path: string): string {
  return b64url(crypto.createHmac('sha256', Buffer.from(k.idKey, 'base64')).update('orb-path:' + JSON.stringify([root, path])).digest())
}

export function gitBlobSha (data: Uint8Array): string {
  return crypto.createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex')
}

// ---- AES-256-GCM -------------------------------------------------------------

function gcmSeal (key: Buffer, plain: Uint8Array, aad: string): Buffer {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', key, iv)
  c.setAAD(Buffer.from(aad))
  const ct = Buffer.concat([c.update(plain), c.final()])
  return Buffer.concat([iv, ct, c.getAuthTag()])
}

function gcmOpen (key: Buffer, data: Uint8Array, aad: string): Buffer {
  const buf = Buffer.from(data)
  if (buf.length < 28) throw new Error('Encrypted data too short')
  const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12))
  d.setAAD(Buffer.from(aad))
  d.setAuthTag(buf.subarray(buf.length - 16))
  return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()])
}

function vaultKey (keys: Record<string, string>, version: number): Buffer {
  const k = keys[version]
  if (!k) throw new Error(`No key for version ${version}`)
  return Buffer.from(k, 'base64')
}

// account + id + key version are bound in, so a file can't be swapped for another or moved
const fileAad = (account: string, id: string, kv: number) => `orb1|file|${account}|${id}|${kv}`
const metaAad = (account: string, id: string, kv: number) => `orb1|meta|${account}|${id}|${kv}`

export function encryptFile (keys: Record<string, string>, kv: number, account: string, id: string, plain: Uint8Array): Buffer {
  return gcmSeal(vaultKey(keys, kv), zlib.gzipSync(plain), fileAad(account, id, kv))
}

export function decryptFile (keys: Record<string, string>, kv: number, account: string, id: string, data: Uint8Array, maxBytes = 10 * 1024 * 1024): Buffer {
  return zlib.gunzipSync(gcmOpen(vaultKey(keys, kv), data, fileAad(account, id, kv)), { maxOutputLength: maxBytes })
}

export function encryptMeta (keys: Record<string, string>, kv: number, account: string, id: string, meta: FileMeta): Buffer {
  return gcmSeal(vaultKey(keys, kv), Buffer.from(JSON.stringify(meta)), metaAad(account, id, kv))
}

export function decryptMeta (keys: Record<string, string>, kv: number, account: string, id: string, data: Uint8Array): FileMeta {
  const m = JSON.parse(gcmOpen(vaultKey(keys, kv), data, metaAad(account, id, kv)).toString('utf8'))
  if (typeof m?.root !== 'string' || typeof m.path !== 'string' || typeof m.sha !== 'string' || !/^[0-9a-f]{40}$/.test(m.sha) || !Number.isFinite(m.size)) throw new Error('Bad file details')
  return { root: m.root, path: m.path, sha: m.sha, size: m.size }
}

// text only the owner reads back (e.g. their own name for someone they approved)
export function encryptForSelf (k: VaultKeys, text: string): Buffer {
  return gcmSeal(crypto.createHash('sha256').update('orb-self:').update(Buffer.from(k.idKey, 'base64')).digest(), Buffer.from(text), 'orb1|self')
}

export function decryptForSelf (k: VaultKeys, data: Uint8Array): string {
  return gcmOpen(crypto.createHash('sha256').update('orb-self:').update(Buffer.from(k.idKey, 'base64')).digest(), data, 'orb1|self').toString('utf8')
}

// ---- sealed box: hybrid X25519 + ML-KEM-768, HKDF-SHA256, AES-256-GCM ----------
//
// Both shared secrets go into one HKDF, so the sealed key stays safe as long as either X25519
// or ML-KEM-768 holds (the X-Wing style "KEM combiner"; the salt binds both ciphertexts and the
// recipient's whole public key). Layout: 0x02 | ephemeral X25519 (32) | ML-KEM ciphertext (1088)
// | nonce (12) | ciphertext | tag (16).
const SEAL_V2 = 2
const SEAL_HEAD = 1 + X_LEN + PQ_CT_LEN

function sealKey (xShared: Buffer, pqShared: Buffer, ephPub: Buffer, pqCt: Buffer, recipientPublic: string, context: string): Buffer {
  const salt = crypto.createHash('sha256').update('orb-seal-v2').update(ephPub).update(pqCt).update(unb64url(recipientPublic)).digest()
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.concat([pqShared, xShared]), salt, 'orb-seal-v2|' + context, 32))
}

export function sealTo (recipientPublic: string, plain: Uint8Array, context: string): Buffer {
  const r = splitPublic(recipientPublic)
  const eph = crypto.generateKeyPairSync('x25519')
  const ephPub = unb64url(rawPublic(eph.publicKey))
  const xShared = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: r.x })
  const enc = (crypto as any).encapsulate(r.pq) as { sharedKey: Buffer, ciphertext: Buffer }
  const pqCt = Buffer.from(enc.ciphertext)
  if (pqCt.length !== PQ_CT_LEN) throw new Error('Unexpected ML-KEM ciphertext size')
  const key = sealKey(xShared, Buffer.from(enc.sharedKey), ephPub, pqCt, recipientPublic, context)
  return Buffer.concat([Buffer.from([SEAL_V2]), ephPub, pqCt, gcmSeal(key, plain, 'orb-seal-v2|' + context)])
}

export function openSealed (k: VaultKeys, data: Uint8Array, context: string): Buffer {
  const buf = Buffer.from(data)
  if (buf.length < SEAL_HEAD + 28 || buf[0] !== SEAL_V2) throw new Error('Sealed data not readable (update Orbhoarder)')
  const ephPub = buf.subarray(1, 1 + X_LEN)
  const pqCt = buf.subarray(1 + X_LEN, SEAL_HEAD)
  const xShared = crypto.diffieHellman({ privateKey: privateFrom(k), publicKey: publicFromRaw(b64url(ephPub)) })
  const pqShared = Buffer.from((crypto as any).decapsulate(pqPrivateFrom(k), pqCt))
  const key = sealKey(xShared, pqShared, ephPub, pqCt, k.publicKey, context)
  return gcmOpen(key, buf.subarray(SEAL_HEAD), 'orb-seal-v2|' + context)
}

// What an approval carries to the friend: the owner's vault key and the name they go by
export interface GrantGift { k: string, kv: number, name: string }

export function sealGrant (granteePublic: string, owner: string, grantee: string, gift: GrantGift): Buffer {
  return sealTo(granteePublic, Buffer.from(JSON.stringify(gift)), `grant|${owner}|${grantee}`)
}

export function openGrant (k: VaultKeys, owner: string, me: string, data: Uint8Array): GrantGift {
  const g = JSON.parse(openSealed(k, data, `grant|${owner}|${me}`).toString('utf8'))
  if (typeof g?.k !== 'string' || !Number.isInteger(g.kv) || typeof g.name !== 'string') throw new Error('Bad approval')
  return g
}

// What an access request carries to the owner: the name the asker goes by, and a short message
export interface RequestNote { name: string, message: string }

// The note is bound to the asker's public key, so the service can't swap in a key of its own
// on a real request: the owner's PC opens the note only with the key the request carries.
export function sealNote (ownerPublic: string, owner: string, requester: string, requesterPublic: string, note: RequestNote): Buffer {
  return sealTo(ownerPublic, Buffer.from(JSON.stringify(note)), `request|${owner}|${requester}|${keyHash(requesterPublic)}`)
}

export function openNote (k: VaultKeys, me: string, requester: string, requesterPublic: string, data: Uint8Array): RequestNote {
  const n = JSON.parse(openSealed(k, data, `request|${me}|${requester}|${keyHash(requesterPublic)}`).toString('utf8'))
  return { name: typeof n?.name === 'string' ? n.name : '', message: typeof n?.message === 'string' ? n.message : '' }
}

// ---- recovery code ------------------------------------------------------------

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

// 160 random bits as 32 characters in groups of four: ABCD-EFGH-...
export function newRecoveryCode (): string {
  const bytes = crypto.randomBytes(20)
  let bits = 0
  let value = 0
  let out = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  return out.match(/.{4}/g)!.join('-')
}

export function normaliseRecoveryCode (code: string): string | null {
  const c = code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (!/^[0-9A-HJKMNP-TV-Z]{32}$/.test(c)) return null
  return c.match(/.{4}/g)!.join('-')
}

// The key the recovery code stands for. Kept (encrypted) on this PC so the backup can be
// refreshed after a key change without asking for the code again.
export function recoveryKey (code: string, account: string): Buffer {
  const c = normaliseRecoveryCode(code)
  if (!c) throw new Error('That recovery code is not complete')
  return crypto.scryptSync(c, 'orb-recovery|' + account, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
}

export function backupKeys (backupKey: Buffer, account: string, k: VaultKeys): Buffer {
  return gcmSeal(backupKey, Buffer.from(JSON.stringify(k)), 'orb1|backup|' + account)
}

export function restoreKeys (backupKey: Buffer, account: string, data: Uint8Array): VaultKeys {
  let k: unknown
  try {
    k = JSON.parse(gcmOpen(backupKey, data, 'orb1|backup|' + account).toString('utf8'))
  } catch {
    throw new Error('That recovery code does not match')
  }
  if (!validKeys(k)) throw new Error('The key backup is damaged')
  return k
}

// ---- key check --------------------------------------------------------------------
// The service hands out public keys, so a player can compare a short code with a friend (in a
// Discord message, say) to be sure the key they approve is really that friend's.
export function keyHash (publicKey: string): string {
  return crypto.createHash('sha256').update('orb-key|').update(unb64url(publicKey)).digest('hex')
}

// 60 bits of the key's hash as XXXX-XXXX-XXXX (letters and digits without look-alikes)
export function keyCheck (publicKey: string): string {
  const h = Buffer.from(keyHash(publicKey), 'hex')
  let bits = 0
  let value = 0
  let out = ''
  for (const b of h) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5 && out.length < 12) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
    value &= (1 << bits) - 1
    if (out.length >= 12) break
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`
}
