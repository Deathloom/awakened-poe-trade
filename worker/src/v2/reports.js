// Orbhoarder problem reports (22 Dec 2026): POST /v2/report from a signed-in player who turned
// automatic reports on. The text is scrubbed on their PC (main/src/report-scrub.ts) and checked
// again here; nothing names the player (the account id is opaque and only used for the caps).
//   POST /v2/report   { key, title, body, version }  ->  { stored: true, count }
import { dayNumber } from './ids.js'

export const REPORT_LIMITS = {
  perDay: 20,          // reports one account can send in a day (new or repeat)
  rows: 500,           // problems kept at once (new keys refused past this)
  keepDays: 30,
  title: 140,
  body: 12_000,
  version: 40
}

export class ReportError extends Error {
  constructor (status, message) { super(message); this.status = status }
}

// a Windows or Unix home folder, a token or a cookie that slipped through on the PC
export function serverScrub (text) {
  return String(text)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s"'`]+/gi, '<home>')
    .replace(/\/(home|Users)\/[^/\s"'`]+/g, '/<home>')
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|orb_[A-Za-z0-9._-]{20,})\b/g, '<token>')
    .replace(/(authorization|bearer|poesessid|token|secret|password)(["'\s:=]+)[^\s"'&,;]{8,}/gi, '$1$2<hidden>')
}

export function cleanReport (b) {
  if (!b || typeof b !== 'object') throw new ReportError(400, 'Bad report')
  const key = typeof b.key === 'string' && /^[a-f0-9]{12}$/.test(b.key) ? b.key : null
  if (!key) throw new ReportError(400, 'Bad report key')
  const title = typeof b.title === 'string' ? serverScrub(b.title.replace(/\s+/g, ' ').trim()).slice(0, REPORT_LIMITS.title) : ''
  const body = typeof b.body === 'string' ? serverScrub(b.body).slice(0, REPORT_LIMITS.body) : ''
  const version = typeof b.version === 'string' && /^[0-9A-Za-z.+-]{1,40}$/.test(b.version) ? b.version : ''
  if (!title || !body || !version) throw new ReportError(400, 'Bad report')
  return { key, title, body, version }
}

export async function storeReport (db, account, raw, nowMs) {
  const r = cleanReport(raw)
  const day = dayNumber(nowMs)
  const now = Math.floor(nowMs / 1000)
  // daily cap per account
  const lim = await db.prepare('SELECT n FROM report_limits WHERE account = ? AND day = ?').bind(account, day).first()
  if (Number(lim?.n ?? 0) >= REPORT_LIMITS.perDay) throw new ReportError(429, 'Enough reports for today')
  const old = await db.prepare('SELECT count FROM reports WHERE key = ?').bind(r.key).first()
  if (!old) {
    const c = await db.prepare('SELECT COUNT(*) AS n FROM reports').first()
    if (Number(c?.n ?? 0) >= REPORT_LIMITS.rows) throw new ReportError(503, 'Report store is full')
  }
  const seen = await db.prepare('SELECT 1 AS ok FROM report_seen WHERE key = ? AND account = ?').bind(r.key, account).first()
  const stmts = [
    db.prepare('INSERT INTO report_limits (account, day, n) VALUES (?, ?, 1) ON CONFLICT (account, day) DO UPDATE SET n = n + 1').bind(account, day),
    old
      ? db.prepare('UPDATE reports SET count = count + 1, players = players + ?, version = ?, last = ? WHERE key = ?').bind(seen ? 0 : 1, r.version, now, r.key)
      : db.prepare('INSERT INTO reports (key, title, body, version, count, players, first, last) VALUES (?, ?, ?, ?, 1, 1, ?, ?)').bind(r.key, r.title, r.body, r.version, now, now),
    db.prepare('INSERT OR IGNORE INTO report_seen (key, account) VALUES (?, ?)').bind(r.key, account),
    // housekeeping: old problems and old daily counters go
    db.prepare('DELETE FROM report_seen WHERE key IN (SELECT key FROM reports WHERE last < ?)').bind(now - REPORT_LIMITS.keepDays * 86400),
    db.prepare('DELETE FROM reports WHERE last < ?').bind(now - REPORT_LIMITS.keepDays * 86400),
    db.prepare('DELETE FROM report_limits WHERE day < ?').bind(day - 2)
  ]
  await db.batch(stmts)
  return { stored: true, count: Number(old?.count ?? 0) + 1 }
}
