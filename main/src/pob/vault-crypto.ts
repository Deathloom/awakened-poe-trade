// Deathloom fork: encryption for private build sharing (pure Node, no Electron; tested in
// tests/vault-crypto.test.mjs).
//
// Every build is encrypted on the player's PC before it leaves, so the login service (and
// whoever runs it) only ever stores ciphertext:
//   - each player has an identity key pair (X25519) and a vault key (AES-256-GCM, versioned)
//   - files and their names are encrypted with the vault key; the server sees an opaque id
//   - approving a friend seals the vault key to the friend's public key
//   - access-request notes are sealed to the owner's public key
//   - a recovery code (shown once) encrypts a backup of the keys for a new PC
import * as crypto from 'crypto'
import * as zlib from 'zlib'

export interface VaultKeys {
  v: 1
  // X25519 identity: private key as PKCS#8 DER (base64), public key raw 32 bytes (base64url)
  privateKey: string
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

export function newKeys (): VaultKeys {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519')
  return {
    v: 1,
    privateKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    publicKey: rawPublic(publicKey),
    idKey: crypto.randomBytes(32).toString('base64'),
    vaultKeys: { 0: crypto.randomBytes(32).toString('base64') },
    keyVersion: 0
  }
}

export function validKeys (k: unknown): k is VaultKeys {
  const o = k as VaultKeys
  return Boolean(o) && o.v === 1 && typeof o.privateKey === 'string' && /^[A-Za-z0-9_-]{43}$/.test(o.publicKey) &&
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

function privateFrom (k: VaultKeys): crypto.KeyObject {
  return crypto.createPrivateKey({ key: Buffer.from(k.privateKey, 'base64'), format: 'der', type: 'pkcs8' })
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

// ---- sealed box (X25519 + HKDF-SHA256 + AES-256-GCM) ------------------------

export function sealTo (recipientPublic: string, plain: Uint8Array, context: string): Buffer {
  const eph = crypto.generateKeyPairSync('x25519')
  const ephPub = Buffer.from(rawPublic(eph.publicKey), 'base64url')
  const shared = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: publicFromRaw(recipientPublic) })
  const key = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.concat([ephPub, unb64url(recipientPublic)]), 'orb-seal-v1|' + context, 32))
  return Buffer.concat([ephPub, gcmSeal(key, plain, 'orb-seal-v1|' + context)])
}

export function openSealed (k: VaultKeys, data: Uint8Array, context: string): Buffer {
  const buf = Buffer.from(data)
  if (buf.length < 32 + 28) throw new Error('Sealed data too short')
  const ephPub = buf.subarray(0, 32)
  const shared = crypto.diffieHellman({ privateKey: privateFrom(k), publicKey: publicFromRaw(b64url(ephPub)) })
  const key = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.concat([ephPub, unb64url(k.publicKey)]), 'orb-seal-v1|' + context, 32))
  return gcmOpen(key, buf.subarray(32), 'orb-seal-v1|' + context)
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

export function sealNote (ownerPublic: string, owner: string, requester: string, note: RequestNote): Buffer {
  return sealTo(ownerPublic, Buffer.from(JSON.stringify(note)), `request|${owner}|${requester}`)
}

export function openNote (k: VaultKeys, me: string, requester: string, data: Uint8Array): RequestNote {
  const n = JSON.parse(openSealed(k, data, `request|${me}|${requester}`).toString('utf8'))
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
