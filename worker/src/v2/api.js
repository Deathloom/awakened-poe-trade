// Orbhoarder private sync (v2): the API behind /v2/. Storage is Cloudflare D1 only (binding DB).
//
// The service only ever holds ciphertext made on the player's PC, opaque account ids and
// numbers. It can't read a build, a file name, a friend's name or a note: those are encrypted
// with keys that never leave the players' PCs. What it does enforce:
//   - a player writes only their own files, within size and daily limits
//   - a player reads someone else's (encrypted) files only after that owner approved them
//   - access requests go only to a share code the owner handed out; the owner can change it
//
//   GET    /v2/me                        account, share code, usage, limits
//   PUT    /v2/me/key                    { publicKey, keyVersion?, backup? } (set up / new keys)
//   GET    /v2/me/backup                 the key backup (encrypted with the recovery code)
//   POST   /v2/me/share-code             a new share code (the old one stops working)
//   DELETE /v2/me                        delete the account and everything in it
//   GET    /v2/share/<code>              { account, publicKey } of whoever has that code
//   GET    /v2/vault/<account>           file list: id, rev, keyVersion, size, meta (encrypted)
//   GET    /v2/vault/<account>/<id>      the encrypted file (raw bytes)
//   PUT    /v2/vault/me/<id>             raw encrypted bytes; headers X-Orb-Meta, X-Orb-Key-Version, X-Orb-If-Rev
//   DELETE /v2/vault/me/<id>?rev=N
//   GET    /v2/requests                  { incoming, outgoing }
//   POST   /v2/requests                  { shareCode, publicKey, note }  ask for access
//   DELETE /v2/requests/<id>             turn down (owner) or withdraw (asker)
//   GET    /v2/grants                    { given, received }
//   PUT    /v2/grants/<account>          { wrapped, keyVersion, label? }  approve or re-key (owner)
//   DELETE /v2/grants/<account>          stop sharing with them (owner) or stop following (grantee)
//   GET    /v2/board                     open listings with comments
//   POST   /v2/board                     { title, body, name }
//   POST   /v2/board/<id>/comments       { body, name }
//   POST   /v2/board/<id>/close          { reason } (poster only)
//   POST   /v2/report                    { key, title, body, version } problem report (reports.js)
//   POST   /v2/milestone                 { key, game, league, cls?, name?, role? } opt-in Discord post (milestones.js)
//   DELETE /v2/milestones                take down your milestone and drop posts
//   POST   /v2/drop                      { item, band, game, league, name? } Share to #drops (milestones.js)

import {
  validAccount, validObjectId, validPublicKey, normaliseShareCode, randomShareCode, bytesFrom,
  cleanName, cleanText, dayNumber, limits
} from './ids.js'
import { b64url } from '../lib.js'
import { storeReport, ReportError } from './reports.js'
import { queueMilestone, removeMilestones, queueDrop, MilestoneError } from './milestones.js'

export class ApiError extends Error {
  constructor (status, message) { super(message); this.status = status }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
})

async function body (request, max = 200_000) {
  const len = Number(request.headers.get('content-length') || 0)
  if (len > max) throw new ApiError(413, 'Too big')
  const text = await request.text()
  if (text.length > max) throw new ApiError(413, 'Too big')
  try {
    const v = JSON.parse(text)
    if (v && typeof v === 'object' && !Array.isArray(v)) return v
  } catch {}
  throw new ApiError(400, 'Bad JSON body')
}

const b64 = (bytes) => bytes == null ? null : b64url(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes))

// A new account row on first use, and the daily counters rolled over
async function touch (db, acct, nowMs, L) {
  const day = dayNumber(nowMs)
  let row = await db.prepare('SELECT * FROM accounts WHERE id = ?').bind(acct).first()
  if (!row) {
    // With sign-in open to anyone, caps on new accounts keep the free D1 plan from being filled
    // by many throwaway Discord accounts (only checked when an account is made)
    const dayStart = day * 86400
    const c = await db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN created >= ? THEN 1 ELSE 0 END), 0) AS today FROM accounts').bind(dayStart).first()
    if (Number(c?.total) >= L.accounts) throw new ApiError(503, 'Build sharing is full right now. Ask in the Orbhoarder Discord.')
    if (Number(c?.today) >= L.newAccountsPerDay) throw new ApiError(503, 'Build sharing has had a lot of new players today. Try again tomorrow.')
    for (let i = 0; i < 3 && !row; i++) {
      await db.prepare('INSERT OR IGNORE INTO accounts (id, created, share_code, day, last_seen) VALUES (?, ?, ?, ?, ?)')
        .bind(acct, Math.floor(nowMs / 1000), randomShareCode(), day, day).run()
      row = await db.prepare('SELECT * FROM accounts WHERE id = ?').bind(acct).first()
    }
    if (!row) throw new ApiError(503, 'Could not set up your account, try again')
  }
  if (row.day !== day || row.last_seen !== day) {
    await db.prepare('UPDATE accounts SET day = ?, day_writes = CASE WHEN day = ? THEN day_writes ELSE 0 END, day_requests = CASE WHEN day = ? THEN day_requests ELSE 0 END, last_seen = ? WHERE id = ?')
      .bind(day, day, day, day, acct).run()
    if (row.day !== day) { row.day_writes = 0; row.day_requests = 0 }
    row.day = day
    row.last_seen = day
  }
  return row
}

async function canRead (db, me, owner) {
  if (owner === me) return true
  return Boolean(await db.prepare('SELECT 1 AS ok FROM grants WHERE owner = ? AND grantee = ?').bind(owner, me).first())
}

function meInfo (row, env) {
  const L = limits(env)
  return {
    account: row.id,
    shareCode: row.share_code,
    publicKey: row.public_key ?? null,
    keyVersion: row.key_version,
    hasBackup: row.backup != null,
    usage: { bytes: row.bytes, files: row.objects },
    limits: { fileBytes: L.fileBytes, accountBytes: L.accountBytes, files: L.accountObjects }
  }
}

export async function v2api (request, env, me, nowMs) {
  const db = env.DB
  const url = new URL(request.url)
  const m = request.method
  const p = url.pathname.replace(/^\/v2/, '')
  const L = limits(env)
  // problem reports don't need a sharing account (no row is made for them)
  if (p === '/report' && m === 'POST') {
    try {
      return json(await storeReport(db, me, await body(request, 40_000), nowMs))
    } catch (e) {
      if (e instanceof ReportError) throw new ApiError(e.status, e.message)
      throw e
    }
  }
  // milestone posts don't need a sharing account either (30 Dec 2026)
  if ((p === '/milestone' && m === 'POST') || (p === '/milestones' && m === 'DELETE') || (p === '/drop' && m === 'POST')) {
    try {
      if (p === '/drop') return json(await queueDrop(db, me, await body(request, 4_000), nowMs))
      return json(p === '/milestone' ? await queueMilestone(db, me, await body(request, 4_000), nowMs) : await removeMilestones(db, me))
    } catch (e) {
      if (e instanceof MilestoneError) throw new ApiError(e.status, e.message)
      throw e
    }
  }
  const row = await touch(db, me, nowMs, L)
  let mm

  // ---- me ----
  if (p === '/me' && m === 'GET') return json(meInfo(row, env))

  if (p === '/me/key' && m === 'PUT') {
    const b = await body(request, 120_000)
    if (!validPublicKey(b.publicKey)) throw new ApiError(400, 'Bad public key')
    const kv = b.keyVersion === undefined ? row.key_version : Number(b.keyVersion)
    if (!Number.isInteger(kv) || kv < 0 || kv > 1e6) throw new ApiError(400, 'Bad key version')
    let backup = row.backup
    if (b.backup !== undefined) {
      backup = b.backup === null ? null : bytesFrom(b.backup, L.backupBytes)
      if (b.backup !== null && !backup) throw new ApiError(400, 'Bad key backup')
    }
    // a new public key: approvals sealed to the old key are no use any more
    const stmts = [db.prepare('UPDATE accounts SET public_key = ?, key_version = ?, backup = ? WHERE id = ?').bind(b.publicKey, kv, backup, me)]
    if (row.public_key && row.public_key !== b.publicKey) {
      stmts.push(db.prepare('DELETE FROM grants WHERE grantee = ?').bind(me))
      stmts.push(db.prepare('DELETE FROM requests WHERE requester = ?').bind(me))
    }
    await db.batch(stmts)
    return json(meInfo({ ...row, public_key: b.publicKey, key_version: kv, backup }, env))
  }

  if (p === '/me/backup' && m === 'GET') {
    if (row.backup == null) return json({ message: 'No key backup' }, 404)
    return json({ backup: b64(row.backup) })
  }

  if (p === '/me/share-code' && m === 'POST') {
    for (let i = 0; i < 3; i++) {
      const code = randomShareCode()
      const r = await db.prepare('UPDATE OR IGNORE accounts SET share_code = ? WHERE id = ?').bind(code, me).run()
      if (r.meta?.changes) return json({ shareCode: code })
    }
    throw new ApiError(503, 'Try again')
  }

  if (p === '/me' && m === 'DELETE') {
    await db.batch([
      db.prepare('DELETE FROM chunks WHERE account = ?').bind(me),
      db.prepare('DELETE FROM objects WHERE account = ?').bind(me),
      db.prepare('DELETE FROM requests WHERE owner = ? OR requester = ?').bind(me, me),
      db.prepare('DELETE FROM grants WHERE owner = ? OR grantee = ?').bind(me, me),
      db.prepare('DELETE FROM board WHERE author = ?').bind(me),
      db.prepare('DELETE FROM accounts WHERE id = ?').bind(me)
    ])
    return json({ deleted: true })
  }

  // ---- share code lookup ----
  if ((mm = /^\/share\/([A-Za-z0-9 -]{12,20})$/.exec(p)) && m === 'GET') {
    const code = normaliseShareCode(decodeURIComponent(mm[1]))
    const who = code && await db.prepare('SELECT id, public_key FROM accounts WHERE share_code = ?').bind(code).first()
    if (!who || !who.public_key || who.id === me) return json({ message: 'No player with that share code' }, 404)
    return json({ account: who.id, publicKey: who.public_key })
  }

  // ---- vault ----
  if ((mm = /^\/vault\/([A-Za-z0-9_-]+)$/.exec(p)) && m === 'GET') {
    const owner = mm[1] === 'me' ? me : mm[1]
    if (!validAccount(owner) || !(await canRead(db, me, owner))) return json({ message: 'Not shared with you' }, 403)
    const { results } = await db.prepare('SELECT id, rev, key_version, size, meta FROM objects WHERE account = ? LIMIT 5000').bind(owner).all()
    return json({
      account: owner,
      files: results.map(r => ({ id: r.id, rev: r.rev, keyVersion: r.key_version, size: r.size, meta: b64(r.meta) }))
    })
  }

  if ((mm = /^\/vault\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/.exec(p))) {
    const owner = mm[1] === 'me' ? me : mm[1]
    const id = mm[2]
    if (!validAccount(owner) || !validObjectId(id)) return json({ message: 'Not Found' }, 404)

    if (m === 'GET') {
      if (!(await canRead(db, me, owner))) return json({ message: 'Not shared with you' }, 403)
      const obj = await db.prepare('SELECT rev, ver, key_version, chunks FROM objects WHERE account = ? AND id = ?').bind(owner, id).first()
      if (!obj) return json({ message: 'Not Found' }, 404)
      const { results } = await db.prepare('SELECT n, data FROM chunks WHERE account = ? AND id = ? AND ver = ? ORDER BY n').bind(owner, id, obj.ver).all()
      if (results.length !== obj.chunks) return json({ message: 'File is being changed, try again' }, 409)
      const parts = results.map(r => r.data instanceof Uint8Array ? r.data : new Uint8Array(r.data))
      const out = new Uint8Array(parts.reduce((a, c) => a + c.length, 0))
      let o = 0
      for (const c of parts) { out.set(c, o); o += c.length }
      return new Response(out, {
        headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Orb-Rev': String(obj.rev), 'X-Orb-Key-Version': String(obj.key_version) }
      })
    }

    if (owner !== me) return json({ message: 'Only your own files can be changed' }, 403)

    if (m === 'PUT') {
      if (row.day_writes >= L.writesPerDay) return json({ message: 'Daily upload limit reached, try again tomorrow' }, 429)
      const meta = bytesFrom(request.headers.get('x-orb-meta') ?? '', L.metaBytes)
      const kv = Number(request.headers.get('x-orb-key-version'))
      const ifRevText = request.headers.get('x-orb-if-rev')
      const ifRev = ifRevText == null ? null : Number(ifRevText)
      if (!meta || !Number.isInteger(kv) || kv < 0 || (ifRev !== null && !Number.isInteger(ifRev))) throw new ApiError(400, 'Bad upload headers')
      const len = Number(request.headers.get('content-length') || 0)
      if (len > L.fileBytes) return json({ message: `File too big (limit ${L.fileBytes} bytes encrypted)` }, 413)
      const data = new Uint8Array(await request.arrayBuffer())
      if (data.length === 0 || data.length > L.fileBytes) return json({ message: `File too big (limit ${L.fileBytes} bytes encrypted)` }, 413)

      const cur = await db.prepare('SELECT rev, size FROM objects WHERE account = ? AND id = ?').bind(me, id).first()
      if (ifRev !== null && (cur?.rev ?? 0) !== ifRev) return json({ message: 'Changed elsewhere, pull first', rev: cur?.rev ?? 0 }, 409)
      const addBytes = data.length - (cur?.size ?? 0)
      const addFiles = cur ? 0 : 1
      if (row.bytes + addBytes > L.accountBytes) return json({ message: 'Your cloud space is full: delete some builds from sharing' }, 413)
      if (row.objects + addFiles > L.accountObjects) return json({ message: 'Too many files in your cloud space' }, 413)

      const rev = (cur?.rev ?? 0) + 1
      const ver = b64url(crypto.getRandomValues(new Uint8Array(9)))
      const n = Math.max(1, Math.ceil(data.length / L.chunkBytes))
      const t = Math.floor(nowMs / 1000)
      // chunks first under a fresh name, then the file row only if nobody else wrote meanwhile
      const stmts = []
      for (let i = 0; i < n; i++) {
        stmts.push(db.prepare('INSERT INTO chunks (account, id, ver, n, data) VALUES (?, ?, ?, ?, ?)')
          .bind(me, id, ver, i, data.subarray(i * L.chunkBytes, (i + 1) * L.chunkBytes)))
      }
      stmts.push(cur
        ? db.prepare('UPDATE objects SET rev = ?, ver = ?, key_version = ?, size = ?, chunks = ?, meta = ?, updated = ? WHERE account = ? AND id = ? AND rev = ?')
          .bind(rev, ver, kv, data.length, n, meta, t, me, id, cur.rev)
        : db.prepare('INSERT OR IGNORE INTO objects (account, id, rev, ver, key_version, size, chunks, meta, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(me, id, rev, ver, kv, data.length, n, meta, t))
      const res = await db.batch(stmts)
      if (!res[res.length - 1].meta?.changes) {
        await db.prepare('DELETE FROM chunks WHERE account = ? AND id = ? AND ver = ?').bind(me, id, ver).run()
        return json({ message: 'Changed elsewhere, pull first' }, 409)
      }
      await db.batch([
        db.prepare('DELETE FROM chunks WHERE account = ? AND id = ? AND ver <> ?').bind(me, id, ver),
        db.prepare('UPDATE accounts SET bytes = MAX(0, bytes + ?), objects = MAX(0, objects + ?), day_writes = day_writes + 1 WHERE id = ?').bind(addBytes, addFiles, me)
      ])
      return json({ id, rev, size: data.length }, cur ? 200 : 201)
    }

    if (m === 'DELETE') {
      const rev = Number(url.searchParams.get('rev'))
      const cur = await db.prepare('SELECT rev, size FROM objects WHERE account = ? AND id = ?').bind(me, id).first()
      if (!cur) return json({ message: 'Not Found' }, 404)
      if (cur.rev !== rev) return json({ message: 'Changed elsewhere, pull first', rev: cur.rev }, 409)
      const res = await db.batch([
        db.prepare('DELETE FROM objects WHERE account = ? AND id = ? AND rev = ?').bind(me, id, rev),
        db.prepare('DELETE FROM chunks WHERE account = ? AND id = ? AND NOT EXISTS (SELECT 1 FROM objects WHERE account = ? AND id = ?)').bind(me, id, me, id)
      ])
      if (res[0].meta?.changes) {
        await db.prepare('UPDATE accounts SET bytes = MAX(0, bytes - ?), objects = MAX(0, objects - 1) WHERE id = ?').bind(cur.size, me).run()
      }
      return json({ deleted: Boolean(res[0].meta?.changes) })
    }
  }

  // ---- access requests ----
  if (p === '/requests' && m === 'GET') {
    const inc = await db.prepare('SELECT id, requester, requester_key, note, created FROM requests WHERE owner = ? ORDER BY created DESC LIMIT 200').bind(me).all()
    const out = await db.prepare('SELECT id, owner, created FROM requests WHERE requester = ? ORDER BY created DESC LIMIT 200').bind(me).all()
    return json({
      incoming: inc.results.map(r => ({ id: r.id, account: r.requester, publicKey: r.requester_key, note: b64(r.note), created: r.created })),
      outgoing: out.results.map(r => ({ id: r.id, account: r.owner, created: r.created }))
    })
  }

  if (p === '/requests' && m === 'POST') {
    if (row.day_requests >= L.requestsPerDay) return json({ message: 'Too many access requests today, try again tomorrow' }, 429)
    const b = await body(request)
    const code = normaliseShareCode(b.shareCode)
    if (!code) throw new ApiError(400, 'That share code is not right')
    if (!validPublicKey(b.publicKey) || b.publicKey !== row.public_key) throw new ApiError(400, 'Set up private sharing first')
    const note = b.note == null ? null : bytesFrom(b.note, L.noteBytes)
    if (b.note != null && !note) throw new ApiError(400, 'Note too long')
    const owner = await db.prepare('SELECT id, public_key FROM accounts WHERE share_code = ?').bind(code).first()
    if (!owner || !owner.public_key || owner.id === me) return json({ message: 'No player with that share code' }, 404)
    if (await db.prepare('SELECT 1 AS ok FROM grants WHERE owner = ? AND grantee = ?').bind(owner.id, me).first()) {
      return json({ message: 'You can already see their builds' }, 409)
    }
    const pending = await db.prepare('SELECT COUNT(*) AS n FROM requests WHERE owner = ?').bind(owner.id).first()
    if ((pending?.n ?? 0) >= L.pendingPerOwner) return json({ message: 'They have too many open requests right now' }, 429)
    const id = 'q_' + b64url(crypto.getRandomValues(new Uint8Array(12)))
    await db.batch([
      db.prepare('INSERT INTO requests (id, owner, requester, requester_key, note, created) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (owner, requester) DO UPDATE SET requester_key = excluded.requester_key, note = excluded.note, created = excluded.created')
        .bind(id, owner.id, me, b.publicKey, note, Math.floor(nowMs / 1000)),
      db.prepare('UPDATE accounts SET day_requests = day_requests + 1 WHERE id = ?').bind(me)
    ])
    return json({ sent: true, owner: owner.id }, 201)
  }

  if ((mm = /^\/requests\/(q_[A-Za-z0-9_-]{16})$/.exec(p)) && m === 'DELETE') {
    const r = await db.prepare('DELETE FROM requests WHERE id = ? AND (owner = ? OR requester = ?)').bind(mm[1], me, me).run()
    return json({ deleted: Boolean(r.meta?.changes) })
  }

  // ---- grants ----
  if (p === '/grants' && m === 'GET') {
    const given = await db.prepare('SELECT g.grantee, g.key_version, g.label, g.created, a.public_key FROM grants g LEFT JOIN accounts a ON a.id = g.grantee WHERE g.owner = ? LIMIT 500').bind(me).all()
    const received = await db.prepare('SELECT owner, key_version, wrapped, created FROM grants WHERE grantee = ? LIMIT 500').bind(me).all()
    return json({
      given: given.results.map(r => ({ account: r.grantee, keyVersion: r.key_version, label: b64(r.label), publicKey: r.public_key ?? null, created: r.created })),
      received: received.results.map(r => ({ account: r.owner, keyVersion: r.key_version, wrapped: b64(r.wrapped), created: r.created }))
    })
  }

  if ((mm = /^\/grants\/([A-Za-z0-9_-]+)$/.exec(p))) {
    const other = mm[1]
    if (!validAccount(other) || other === me) return json({ message: 'Not Found' }, 404)
    if (m === 'PUT') {
      const b = await body(request)
      const wrapped = bytesFrom(b.wrapped, L.wrappedBytes)
      const kv = Number(b.keyVersion)
      const label = b.label == null ? null : bytesFrom(b.label, L.noteBytes)
      if (!wrapped || !Number.isInteger(kv) || kv < 0 || (b.label != null && !label)) throw new ApiError(400, 'Bad approval')
      const exists = await db.prepare('SELECT 1 AS ok FROM grants WHERE owner = ? AND grantee = ?').bind(me, other).first()
      // a new approval only answers a request they made; an existing one can be re-keyed
      const req = exists ? null : await db.prepare('SELECT id FROM requests WHERE owner = ? AND requester = ?').bind(me, other).first()
      if (!exists && !req) return json({ message: 'They have not asked for access' }, 404)
      if (!exists) {
        const count = await db.prepare('SELECT COUNT(*) AS n FROM grants WHERE owner = ?').bind(me).first()
        if ((count?.n ?? 0) >= L.grants) return json({ message: 'You share with the most players allowed' }, 429)
      }
      await db.batch([
        db.prepare('INSERT INTO grants (owner, grantee, key_version, wrapped, label, created) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (owner, grantee) DO UPDATE SET key_version = excluded.key_version, wrapped = excluded.wrapped, label = COALESCE(excluded.label, grants.label)')
          .bind(me, other, kv, wrapped, label, Math.floor(nowMs / 1000)),
        db.prepare('DELETE FROM requests WHERE owner = ? AND requester = ?').bind(me, other)
      ])
      return json({ approved: true })
    }
    if (m === 'DELETE') {
      const r = await db.prepare('DELETE FROM grants WHERE (owner = ? AND grantee = ?) OR (owner = ? AND grantee = ?)').bind(me, other, other, me).run()
      return json({ deleted: Boolean(r.meta?.changes) })
    }
  }

  // ---- trade board ----
  if (p === '/board' && m === 'GET') {
    const { results } = await db.prepare(
      'SELECT id, parent, author, author_name, title, body, open, created, updated FROM board WHERE (parent IS NULL AND open = 1) OR parent IN (SELECT id FROM board WHERE parent IS NULL AND open = 1) ORDER BY id LIMIT 2000'
    ).all()
    const listings = new Map()
    for (const r of results) {
      if (r.parent == null) listings.set(r.id, { id: r.id, title: r.title, body: r.body, name: r.author_name, mine: r.author === me, created: r.created, updated: r.updated, comments: [] })
    }
    for (const r of results) {
      if (r.parent != null) listings.get(r.parent)?.comments.push({ body: r.body, name: r.author_name, mine: r.author === me, created: r.created })
    }
    return json({ listings: [...listings.values()].sort((a, b) => b.updated - a.updated) })
  }

  if (p === '/board' && m === 'POST') {
    const b = await body(request, 20_000)
    const title = cleanText(b.title, 200)?.replace(/[\r\n]+/g, ' ')
    const text = cleanText(b.body, 8000)
    const name = cleanName(b.name)
    if (!title || !text || !name) throw new ApiError(422, 'Title, text and your name are needed')
    // a problem report from an app without the gateway fix is never a listing everyone reads
    if (text.includes('<!-- loot-goblin-report:')) throw new ApiError(422, 'Problem reports are not board listings')
    if (row.day_writes >= L.writesPerDay) return json({ message: 'Daily limit reached, try again tomorrow' }, 429)
    const open = await db.prepare('SELECT COUNT(*) AS n FROM board WHERE author = ? AND parent IS NULL AND open = 1').bind(me).first()
    if ((open?.n ?? 0) >= L.openListings) return json({ message: 'Close an old listing first' }, 429)
    const t = Math.floor(nowMs / 1000)
    const r = await db.prepare('INSERT INTO board (parent, author, author_name, title, body, created, updated) VALUES (NULL, ?, ?, ?, ?, ?, ?)').bind(me, name, title, text, t, t).run()
    await db.prepare('UPDATE accounts SET day_writes = day_writes + 1 WHERE id = ?').bind(me).run()
    return json({ id: r.meta?.last_row_id ?? null }, 201)
  }

  if ((mm = /^\/board\/(\d{1,9})\/(comments|close)$/.exec(p)) && m === 'POST') {
    const id = Number(mm[1])
    const listing = await db.prepare('SELECT id, author FROM board WHERE id = ? AND parent IS NULL AND open = 1').bind(id).first()
    if (!listing) return json({ message: 'Listing not found or closed' }, 404)
    const b = await body(request, 10_000)
    const t = Math.floor(nowMs / 1000)
    if (mm[2] === 'comments') {
      const text = cleanText(b.body, 2000)
      const name = cleanName(b.name)
      if (!text || !name) throw new ApiError(422, 'Text and your name are needed')
      if (row.day_writes >= L.writesPerDay) return json({ message: 'Daily limit reached, try again tomorrow' }, 429)
      await db.batch([
        db.prepare('INSERT INTO board (parent, author, author_name, title, body, created, updated) VALUES (?, ?, ?, NULL, ?, ?, ?)').bind(id, me, name, text, t, t),
        db.prepare('UPDATE board SET updated = ? WHERE id = ?').bind(t, id),
        db.prepare('UPDATE accounts SET day_writes = day_writes + 1 WHERE id = ?').bind(me)
      ])
      return json({ ok: true }, 201)
    }
    if (listing.author !== me) return json({ message: 'Only the poster can close this listing' }, 403)
    const reason = b.reason === 'not_planned' ? 'not_planned' : 'completed'
    // closed listings and their comments are deleted, not kept
    await db.batch([
      db.prepare('DELETE FROM board WHERE parent = ?').bind(id),
      db.prepare('DELETE FROM board WHERE id = ?').bind(id)
    ])
    return json({ closed: true, reason })
  }

  return json({ message: 'Not Found' }, 404)
}
