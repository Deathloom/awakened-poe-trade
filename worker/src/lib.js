// Orbhoarder login service (Cloudflare Worker): pure helpers, no I/O.
// Tested in tests/login-worker.test.mjs.

const enc = new TextEncoder()
const dec = new TextDecoder()

export const ACCESS_SECONDS = 8 * 3600
export const REFRESH_SECONDS = 30 * 24 * 3600
export const DEVICE_SECONDS = 900

export function b64url (bytes) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function unb64url (text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]*$/.test(text)) throw new Error('bad base64url')
  const s = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(s + '='.repeat((4 - s.length % 4) % 4))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function randomCode (bytes = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)))
}

// 8 letters without vowels or look-alikes, shown as XXXX-XXXX
const USER_CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'
export function randomUserCode () {
  const r = crypto.getRandomValues(new Uint8Array(8))
  let s = ''
  for (let i = 0; i < 8; i++) s += USER_CODE_LETTERS[r[i] % USER_CODE_LETTERS.length]
  return s.slice(0, 4) + '-' + s.slice(4)
}
export function validUserCode (code) {
  return typeof code === 'string' && /^[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(code)
}

// The session secret must be long enough to be worth signing with
export function secretOk (secret) {
  return typeof secret === 'string' && secret.length >= 32
}

async function hmacKey (secret) {
  return await crypto.subtle.importKey('raw', enc.encode('orb-sign:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

async function aesKey (secret) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('orb-seal:' + secret))
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

// Signed token: orb_<payload>.<hmac>. payload.t is the kind: a (access), r (refresh), s (OAuth state)
export async function signToken (secret, payload) {
  const body = b64url(enc.encode(JSON.stringify(payload)))
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body)))
  return 'orb_' + body + '.' + b64url(sig)
}

export async function verifyToken (secret, token, kind, now) {
  if (typeof token !== 'string' || !token.startsWith('orb_') || token.length > 4096) return null
  const parts = token.slice(4).split('.')
  if (parts.length !== 2) return null
  let payload
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64url(parts[1]), enc.encode(parts[0]))
    if (!ok) return null
    payload = JSON.parse(dec.decode(unb64url(parts[0])))
  } catch {
    return null
  }
  if (!payload || typeof payload !== 'object' || payload.t !== kind) return null
  if (typeof payload.exp !== 'number' || payload.exp <= now) return null
  return payload
}

// Encrypted text (the Discord refresh token inside our refresh token)
export async function seal (secret, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(secret), enc.encode(text)))
  return b64url(iv) + '.' + b64url(ct)
}

export async function unseal (secret, sealed) {
  try {
    const [iv, ct] = String(sealed).split('.')
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64url(iv) }, await aesKey(secret), unb64url(ct))
    return dec.decode(pt)
  } catch {
    return null
  }
}

// A folder name PoB accepts (BuildSyncCore validPlayer) and that is safe as a path segment
export function validFolder (name) {
  return typeof name === 'string' && name.length <= 64 && /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(name) && !name.includes('..')
}

// The member's builds folder: FOLDER_MAP (Discord user id -> folder, for friends who already
// have a folder under another name), else their Discord username
export function folderFor (member, folderMapJson) {
  const id = member?.user?.id
  const map = folderMap(folderMapJson)
  if (typeof id === 'string' && validFolder(map[id])) return map[id]
  const name = member?.user?.username
  return validFolder(name) ? name : null
}

export function hasRole (member, roleId) {
  return Boolean(roleId) && Array.isArray(member?.roles) && member.roles.includes(String(roleId))
}

// A path under /contents/ that this player may write: poe1/<folder>/..., poe2/<folder>/...
// or <folder>/... (sync without a root folder). Case-insensitive like Windows.
// Returns the path to send on (rebuilt from the checked parts), or null.
export function writablePath (rawPath, folder) {
  if (typeof rawPath !== 'string' || !validFolder(folder)) return null
  let parts
  try { parts = rawPath.split('/').map(p => decodeURIComponent(p)) } catch { return null }
  if (parts.some(p => p === '' || p === '.' || p === '..' || /[\\/:\u0000-\u001f]/.test(p))) return null
  const f = folder.toLowerCase()
  const root = parts[0].toLowerCase()
  const ok = (root === 'poe1' || root === 'poe2')
    ? parts.length >= 3 && parts[1].toLowerCase() === f
    : parts.length >= 2 && root === f
  return ok ? parts.map(p => encodeURIComponent(p)).join('/') : null
}

// FOLDER_MAP as an object (Discord user id -> folder)
export function folderMap (folderMapJson) {
  try {
    const map = JSON.parse(folderMapJson || '{}')
    return map && typeof map === 'object' && !Array.isArray(map) ? map : {}
  } catch { return {} }
}

// Folder names nobody gets from their Discord username: the root folders, and folders the
// group owner gave to someone in FOLDER_MAP
export function reservedFolder (folder, folderMapJson) {
  const f = String(folder).toLowerCase()
  if (f === 'poe1' || f === 'poe2') return true
  return Object.values(folderMap(folderMapJson)).some(v => typeof v === 'string' && v.toLowerCase() === f)
}

// Who posted: GitHub says the service's own account, so the real poster is kept in a hidden
// marker at the end of the text. Only markers on the service account's own issues count.
const AUTHOR_ANY = /<!-- orb-author:[^>]*-->/g
const AUTHOR = /<!-- orb-author:(\d{1,25}):([A-Za-z0-9_.-]{1,64}) -->/g

export function stripAuthor (body) {
  return String(body ?? '').replace(AUTHOR_ANY, '')
}

export function addAuthor (body, sub, folder) {
  return stripAuthor(body).replace(/\s+$/, '') + `\n\n<!-- orb-author:${sub}:${folder} -->`
}

export function readAuthor (body) {
  if (typeof body !== 'string') return null
  const all = [...body.matchAll(AUTHOR)]
  const last = all[all.length - 1]
  return last ? { sub: last[1], name: last[2] } : null
}

// Issue or comment as the app should see it: the real poster as user.login, marker removed
export function mapPost (post, serviceLogin) {
  if (!post || typeof post !== 'object') return post
  const own = serviceLogin && post.user && typeof post.user.login === 'string' &&
    post.user.login.toLowerCase() === serviceLogin.toLowerCase()
  const author = own ? readAuthor(post.body) : null
  const out = { ...post }
  if (typeof out.body === 'string') out.body = stripAuthor(out.body).replace(/\s+$/, '')
  if (author) out.user = { login: author.name, type: 'User' }
  else if (own) out.user = { login: post.user.login, type: 'User' }
  return out
}

// Query keys passed on to GitHub's issue lists
const ISSUE_QUERY = ['state', 'labels', 'sort', 'direction', 'per_page', 'page', 'since']
export function issueQuery (search) {
  const inp = new URLSearchParams(search)
  const out = new URLSearchParams()
  for (const k of ISSUE_QUERY) {
    const v = inp.get(k)
    if (v !== null && v.length <= 100) out.set(k, v)
  }
  const s = out.toString()
  return s ? '?' + s : ''
}

export function escapeHtml (s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

export function parseForm (text) {
  const p = new URLSearchParams(String(text ?? ''))
  const out = {}
  for (const [k, v] of p) out[k] = v
  return out
}
