// Deathloom fork (N4): "Save diagnostics" (Settings → Tools). One .zip a friend can
// attach to a bug report: the app log, system info, the health check and the
// settings, with personal data taken out first. Nothing is sent anywhere; the file
// is only written where the person picks. No Electron imports, so the tests can
// run it in plain Node.

import * as zlib from 'zlib'
import { scrubText } from './report-scrub'

export interface Identity {
  // Windows home folder (holds the Windows user name)
  home: string
  // Windows user name, also when it shows up outside the home folder
  userName?: string
  // PoE account names, PoB player / GitHub login, character name (from the settings)
  names?: string[]
}

function escapeRe (s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Everything the problem reports already take out (home folder, GitHub tokens,
// Bearer headers, POESESSID, token-like values), plus what a whole log may hold:
// account / character names, the Windows user name anywhere, other users'
// folders, the phone-link key, LAN addresses and e-mail addresses.
export function redact (text: string, id: Identity): string {
  let out = scrubText(text, id.home)
  const names = [...new Set((id.names ?? []).map(n => n.trim()).filter(n => n.length >= 3))]
    // longest first, so "Name#1234" goes before "Name"
    .sort((a, b) => b.length - a.length)
  for (const n of names) {
    out = out.replace(new RegExp(`(?<![A-Za-z0-9_])${escapeRe(n)}(?![A-Za-z0-9_])`, 'gi'), '<name>')
  }
  out = out
    // any C:\Users\<someone>\ left (another drive, OneDrive, an old user)
    .replace(/([\\/]Users[\\/]+)(?!%USERPROFILE%)[^\\/"'\s<>:]+/gi, '$1<user>')
    .replace(/([\\/]home[\\/]+)[^\\/"'\s<>:]+/g, '$1<user>')
  const user = id.userName?.trim() ?? ''
  if (user.length >= 3) {
    out = out.replace(new RegExp(`(?<![A-Za-z0-9_])${escapeRe(user)}(?![A-Za-z0-9_])`, 'gi'), '<user>')
  }
  return out
    // phone link key in a URL (?desktop&key=…)
    .replace(/([?&]key=)[A-Za-z0-9_~.-]+/gi, '$1<key>')
    // PoE account names carry a #1234 tag
    .replace(/(?<![A-Za-z0-9_])[A-Za-z0-9_]{3,}#\d{4}(?!\d)/g, '<account>')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>')
    .replace(/\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/g, '<lan-ip>')
}

// Names to take out, read from the settings: account names, PoB player, character
const NAME_KEYS = new Set(['accountName', 'player', 'character', 'login', 'githubLogin', 'friend', 'friends'])
// Values left out of the settings copy altogether
const SECRET_KEY = /token|secret|password|passwd|session|cookie|auth|credential|apikey|api_key|remotekey/i
// Free text the person typed (chat commands, quick whispers, notes): may hold names
const TEXT_KEYS = new Set(['text', 'notes', 'note', 'message'])

export function namesInSettings (settings: unknown): string[] {
  const out: string[] = []
  const walk = (v: unknown, depth: number) => {
    if (depth > 12 || v == null || typeof v !== 'object') return
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (NAME_KEYS.has(k) && typeof x === 'string' && x.trim()) out.push(x.trim())
      else if (NAME_KEYS.has(k) && Array.isArray(x)) out.push(...x.filter((s): s is string => typeof s === 'string' && !!s.trim()))
      else walk(x, depth + 1)
    }
  }
  walk(settings, 0)
  // "Name#1234" also as plain "Name"
  for (const n of [...out]) { const m = /^(.+)#\d+$/.exec(n); if (m) out.push(m[1]) }
  return out
}

// The settings with secrets dropped, names and typed text blanked; strings then go
// through redact() as well (paths)
export function redactSettings (settings: unknown, id: Identity): unknown {
  const walk = (v: unknown, depth: number): unknown => {
    if (depth > 12) return '<deep>'
    if (typeof v === 'string') return redact(v, id)
    if (Array.isArray(v)) return v.map(x => walk(x, depth + 1))
    if (v == null || typeof v !== 'object') return v
    const out: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (SECRET_KEY.test(k)) out[k] = '<removed>'
      else if ((NAME_KEYS.has(k) || TEXT_KEYS.has(k)) && typeof x === 'string') out[k] = x ? '<removed>' : ''
      else out[k] = walk(x, depth + 1)
    }
    return out
  }
  return walk(settings, 0)
}

// --- a small .zip writer (deflate, no extra dependency) ---

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32 (buf: Uint8Array): number {
  let c = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8)
  return (c ^ 0xFFFFFFFF) >>> 0
}

export interface ZipEntry { name: string, data: string | Buffer }

export function makeZip (entries: ZipEntry[], when = new Date()): Buffer {
  const dosTime = (when.getHours() << 11) | (when.getMinutes() << 5) | Math.floor(when.getSeconds() / 2)
  const dosDate = ((Math.max(when.getFullYear(), 1980) - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const e of entries) {
    // plain names only: no folders, no "..", nothing absolute
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(e.name)) throw new Error(`bad zip entry name: ${e.name}`)
    const raw = typeof e.data === 'string' ? Buffer.from(e.data, 'utf8') : e.data
    const packed = zlib.deflateRawSync(raw)
    const name = Buffer.from(e.name, 'utf8')
    const crc = crc32(raw)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6) // UTF-8 names
    local.writeUInt16LE(8, 8) // deflate
    local.writeUInt16LE(dosTime, 10)
    local.writeUInt16LE(dosDate, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(packed.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    const cen = Buffer.alloc(46)
    cen.writeUInt32LE(0x02014b50, 0)
    cen.writeUInt16LE(20, 4)
    cen.writeUInt16LE(20, 6)
    cen.writeUInt16LE(0x0800, 8)
    cen.writeUInt16LE(8, 10)
    cen.writeUInt16LE(dosTime, 12)
    cen.writeUInt16LE(dosDate, 14)
    cen.writeUInt32LE(crc, 16)
    cen.writeUInt32LE(packed.length, 20)
    cen.writeUInt32LE(raw.length, 24)
    cen.writeUInt16LE(name.length, 28)
    cen.writeUInt32LE(offset, 42)
    locals.push(local, name, packed)
    central.push(cen, name)
    offset += local.length + name.length + packed.length
  }
  const cenBuf = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(cenBuf.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cenBuf, end])
}
