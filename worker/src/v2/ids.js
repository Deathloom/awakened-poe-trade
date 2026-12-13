// Orbhoarder private sync (v2): pure helpers, no I/O. Tested in tests/private-sync-worker.test.mjs.
//
// Who a player is stays secret, also from whoever runs this service:
// - account id = HMAC(ORB_ACCOUNT_SECRET, Discord id). The Discord id and username are never
//   stored, logged or sent anywhere; only this one-way id is.
// - share code = random, so a friend can ask for access without either side seeing the other's
//   Discord name. The owner can make a new one at any time.

import { b64url } from '../lib.js'

const enc = new TextEncoder()

export async function accountId (secret, discordId) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('ORB_ACCOUNT_SECRET missing or too short')
  if (!/^\d{1,25}$/.test(String(discordId))) throw new Error('bad Discord id')
  const key = await crypto.subtle.importKey('raw', enc.encode('orb-account:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode('discord:' + String(discordId))))
  return 'a_' + b64url(mac).slice(0, 26)
}

export function validAccount (id) {
  return typeof id === 'string' && /^a_[A-Za-z0-9_-]{26}$/.test(id)
}

// 12 letters/digits without look-alikes, shown as XXXX-XXXX-XXXX (about 60 bits)
const SHARE_LETTERS = '23456789BCDFGHJKLMNPQRSTVWXZ'
export function randomShareCode () {
  const r = crypto.getRandomValues(new Uint8Array(12))
  let s = ''
  for (let i = 0; i < 12; i++) s += SHARE_LETTERS[r[i] % SHARE_LETTERS.length]
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`
}

// Accepts what a player types: spaces, lower case, missing dashes
export function normaliseShareCode (code) {
  if (typeof code !== 'string') return null
  const s = code.toUpperCase().replace(/[\s-]/g, '')
  if (s.length !== 12 || [...s].some(c => !SHARE_LETTERS.includes(c))) return null
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`
}

// When a Discord account was made, from its id (Discord "snowflake")
export function discordCreatedMs (discordId) {
  try {
    return Number(BigInt(String(discordId)) >> 22n) + 1420070400000
  } catch {
    return NaN
  }
}

export function oldEnough (discordId, minDays, nowMs) {
  const days = Number(minDays) || 0
  if (days <= 0) return true
  const made = discordCreatedMs(discordId)
  return Number.isFinite(made) && nowMs - made >= days * 86400_000
}

export function blockedSet (text) {
  return new Set(String(text ?? '').split(/[\s,]+/).filter(validAccount))
}

// base64url text from the client -> bytes, with a size cap
export function bytesFrom (text, max) {
  if (typeof text !== 'string' || text.length > Math.ceil(max * 4 / 3) + 4 || !/^[A-Za-z0-9_-]*$/.test(text)) return null
  const s = text.replace(/-/g, '+').replace(/_/g, '/')
  try {
    const bin = atob(s + '='.repeat((4 - s.length % 4) % 4))
    if (bin.length > max) return null
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

export function validObjectId (id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{22,64}$/.test(id)
}

export function validPublicKey (k) {
  // hybrid public key, base64url: X25519 raw (32 bytes) + ML-KEM-768 SPKI DER (1206 bytes)
  return typeof k === 'string' && /^[A-Za-z0-9_-]{1651}$/.test(k)
}

// A display name a player picks for a board post: short plain text, no markup
export function cleanName (name) {
  if (typeof name !== 'string') return null
  const s = name.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()
  return s.length >= 1 && s.length <= 32 ? s : null
}

export function cleanText (text, max) {
  if (typeof text !== 'string') return null
  const s = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
  return s.trim() && s.length <= max ? s : null
}

export function dayNumber (nowMs) {
  return Math.floor(nowMs / 86400_000)
}

// Limits (each can be changed in wrangler.toml [vars] without a code change)
export function limits (env) {
  const n = (k, d) => {
    const v = Number(env?.[k])
    return Number.isFinite(v) && v > 0 ? v : d
  }
  return {
    fileBytes: n('MAX_FILE_BYTES', 4_000_000),
    chunkBytes: Math.min(n('MAX_CHUNK_BYTES', 900_000), 1_900_000),
    accountBytes: n('MAX_ACCOUNT_BYTES', 20_000_000),
    accountObjects: n('MAX_ACCOUNT_FILES', 3000),
    writesPerDay: n('MAX_WRITES_PER_DAY', 2000),
    requestsPerDay: n('MAX_ACCESS_REQUESTS_PER_DAY', 20),
    pendingPerOwner: n('MAX_PENDING_REQUESTS', 100),
    grants: n('MAX_GRANTS', 200),
    openListings: n('MAX_OPEN_LISTINGS', 20),
    callsPerMinute: n('MAX_CALLS_PER_MINUTE', 240),
    accounts: n('MAX_ACCOUNTS', 300),
    newAccountsPerDay: n('MAX_NEW_ACCOUNTS_PER_DAY', 25),
    backupBytes: 64_000,
    // sealed data carries a 1,121-byte hybrid header (X25519 + ML-KEM-768)
    noteBytes: 4_000,
    wrappedBytes: 2_048,
    metaBytes: 2_000
  }
}

// Best-effort calls-per-minute limit, per Worker instance (the daily limits in D1 are the hard ones)
export function rateLimiter () {
  const seen = new Map()
  return (key, max, nowMs) => {
    const minute = Math.floor(nowMs / 60_000)
    const cur = seen.get(key)
    if (!cur || cur.minute !== minute) {
      if (seen.size > 5000) seen.clear()
      seen.set(key, { minute, count: 1 })
      return true
    }
    cur.count++
    return cur.count <= max
  }
}
