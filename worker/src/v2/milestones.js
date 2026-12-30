// Orbhoarder milestones (30 Dec 2026, ideas A2, A6, A7, K3): opt-in posts in #milestones.
//   POST   /v2/milestone    { key, game, league, cls?, name?, role? } → { queued, claim? }
//   DELETE /v2/milestones   take down every post of yours (milestones and drops) and forget them
//   POST   /v2/drop         { item, band, game, league, name? } → { queued } (idea A4)
// Off by default in the app; only the keys below are accepted, at most PER_DAY a day per
// account, once per milestone, game and league. The post never names a Discord account unless
// the player typed /claim in Discord for a role. Pure parts are shared with
// tools/discord-posts.mjs, which posts the queue. Tested in tests/milestones-worker.test.mjs.
import { dayNumber, cleanName } from './ids.js'

export const PER_DAY = 5
export const KEEP_DAYS = 30

// key → what the post says; role = server.json role key a /claim can give
export const MILESTONES = {
  'level-50': { text: 'reached level 50' },
  'level-75': { text: 'reached level 75' },
  'level-90': { text: 'reached level 90' },
  'level-95': { text: 'reached level 95' },
  'level-100': { text: 'reached level 100', role: 'Level 100 club' },
  'campaign-done': { text: 'finished the campaign and reached maps' },
  'maps-100': { text: 'ran 100 maps this league' },
  'maps-500': { text: 'ran 500 maps this league' },
  'maps-1000': { text: 'ran 1,000 maps this league', role: '1,000 maps club' },
  'battles-10': { text: 'fought 10 Conquerors battles', game: 'poe2' },
  'battles-50': { text: 'fought 50 Conquerors battles', game: 'poe2' },
  // no role: the service can't check that someone runs a test build, and Testers opens #testers
  tester: { text: 'is helping test Orbhoarder test builds' }
}

// PoE1 and PoE2 class names a post may show (the player ticks "show my class")
export const CLASSES = new Set([
  'Marauder', 'Duelist', 'Ranger', 'Shadow', 'Witch', 'Templar', 'Scion',
  'Warrior', 'Mercenary', 'Monk', 'Sorceress', 'Huntress', 'Druid'
])

// A name shown in #milestones or #drops: letters, digits, spaces and - only (code review 30 Dec:
// free text in a public channel invites spam, links and look-alike names)
export function safeName (raw) {
  if (raw == null || raw === '') return null
  const s = String(raw).normalize('NFKC').replace(/[^A-Za-z0-9 -]/g, '').replace(/\s+/g, ' ').trim()
  return cleanName(s)
}

export class MilestoneError extends Error {
  constructor (status, message) { super(message); this.status = status }
}

export function cleanMilestone (b) {
  if (!b || typeof b !== 'object') throw new MilestoneError(400, 'Bad milestone')
  const m = typeof b.key === 'string' ? MILESTONES[b.key] : undefined
  if (!m || !Object.hasOwn(MILESTONES, b.key)) throw new MilestoneError(400, 'Unknown milestone')
  if (b.game !== 'poe1' && b.game !== 'poe2') throw new MilestoneError(400, 'Bad game')
  if (m.game && m.game !== b.game) throw new MilestoneError(400, 'That milestone is for the other game')
  const league = typeof b.league === 'string' && /^[A-Za-z0-9 '’:.()-]{2,40}$/.test(b.league.trim()) ? b.league.trim() : null
  if (!league) throw new MilestoneError(400, 'Bad league')
  const cls = typeof b.cls === 'string' && CLASSES.has(b.cls) ? b.cls : null
  const name = safeName(b.name)
  return { key: b.key, game: b.game, league, cls, name, role: b.role === true && !!m.role }
}

// what #milestones shows for one row (no pings: posted with allowed_mentions none)
export function milestoneLine (row) {
  const m = MILESTONES[row.mkey]
  if (!m) return null
  const who = safeName(row.name) ? `**${safeName(row.name)}**` : 'A player'
  const g = row.game === 'poe2' ? 'PoE2' : 'PoE1'
  return `- ${who}${row.cls ? ` (${row.cls})` : ''} ${m.text} · ${g}, ${row.league}`
}

const enc = new TextEncoder()
async function sha256hex (s) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))
  return [...h].map(b => b.toString(16).padStart(2, '0')).join('')
}
const CLAIM_LETTERS = '23456789BCDFGHJKLMNPQRSTVWXZ'
export function claimCode () {
  const r = crypto.getRandomValues(new Uint8Array(8))
  let s = ''
  for (let i = 0; i < 8; i++) s += CLAIM_LETTERS[r[i] % CLAIM_LETTERS.length]
  return `${s.slice(0, 4)}-${s.slice(4)}`
}
export function normaliseClaim (code) {
  const s = String(code ?? '').toUpperCase().replace(/[\s-]/g, '')
  return s.length === 8 && [...s].every(c => CLAIM_LETTERS.includes(c)) ? `${s.slice(0, 4)}-${s.slice(4)}` : null
}

export async function queueMilestone (db, account, raw, nowMs) {
  const r = cleanMilestone(raw)
  const day = dayNumber(nowMs)
  const now = Math.floor(nowMs / 1000)
  const lim = await db.prepare('SELECT n FROM milestone_limits WHERE account = ? AND day = ?').bind(account, day).first()
  if (Number(lim?.n ?? 0) >= PER_DAY) throw new MilestoneError(429, 'Enough milestone posts for today')
  const have = await db.prepare('SELECT id, status, msg_id FROM milestones WHERE account = ? AND mkey = ? AND game = ? AND league = ?').bind(account, r.key, r.game, r.league).first()
  if (have && have.status === 'remove') {
    // 30 Dec 2026: posted again after Remove my posts. Not yet out: it goes back in the queue
    // (no role code: one was handed out or turned down already). Still up: it comes down first.
    if (have.msg_id) return { queued: false, reason: 'still being taken down, try again in an hour' }
    await db.batch([
      db.prepare('UPDATE milestones SET status = ?, cls = ?, name = ?, at = ? WHERE id = ? AND status = ? AND msg_id IS NULL').bind('queued', r.cls, r.name, now, have.id, 'remove'),
      db.prepare('INSERT INTO milestone_limits (account, day, n) VALUES (?, ?, 1) ON CONFLICT (account, day) DO UPDATE SET n = n + 1').bind(account, day)
    ])
    return { queued: true }
  }
  if (have) return { queued: false, reason: 'already posted' }
  // one role code per account per milestone, whatever the league (code review 30 Dec)
  const roled = r.role ? await db.prepare('SELECT id FROM milestones WHERE account = ? AND mkey = ? AND role_asked = 1').bind(account, r.key).first() : null
  const claim = r.role && !roled ? claimCode() : null
  try {
  await db.batch([
    db.prepare('INSERT INTO milestones (account, mkey, game, league, cls, name, status, claim_hash, role_asked, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(account, r.key, r.game, r.league, r.cls, r.name, 'queued', claim ? await sha256hex(claim) : null, claim ? 1 : 0, now),
    db.prepare('INSERT INTO milestone_limits (account, day, n) VALUES (?, ?, 1) ON CONFLICT (account, day) DO UPDATE SET n = n + 1').bind(account, day),
    // a row still queued after 30 days never went out; posted rows stay while the post is up
    db.prepare('DELETE FROM milestones WHERE at < ? AND status = ?').bind(now - KEEP_DAYS * 86400, 'queued'),
    db.prepare('DELETE FROM milestone_limits WHERE day < ?').bind(day - 2)
  ])
  } catch (e) {
    // two requests at once for the same milestone: the UNIQUE index stops the second
    if (/UNIQUE/i.test(String(e?.message))) return { queued: false, reason: 'already posted' }
    throw e
  }
  return claim ? { queued: true, claim } : { queued: true }
}

// every row is marked for the workflow, which takes posts down and then deletes the rows
// (code review 30 Dec: deleting queued rows here could miss a post going out at that moment)
export async function removeMilestones (db, account) {
  await db.batch([
    db.prepare('UPDATE milestones SET status = ?, name = NULL, cls = NULL, claim_hash = NULL, claim_user = NULL WHERE account = ?').bind('remove', account),
    db.prepare('UPDATE drops SET status = ?, name = NULL WHERE account = ?').bind('remove', account)
  ])
  return { removed: true }
}

// ---- idea A4: Share to #drops (manual, off by default) --------------------------------------
export const BANDS = ['1-5', '5-20', '20-100', '100+']
export const DROPS_PER_DAY = 3

export function cleanDrop (b) {
  if (!b || typeof b !== 'object') throw new MilestoneError(400, 'Bad drop')
  if (b.game !== 'poe1' && b.game !== 'poe2') throw new MilestoneError(400, 'Bad game')
  const league = typeof b.league === 'string' && /^[A-Za-z0-9 '’:.()-]{2,40}$/.test(b.league.trim()) ? b.league.trim() : null
  if (!league) throw new MilestoneError(400, 'Bad league')
  // item names: letters, digits, spaces and ' , - only (the workflow also checks poe.ninja knows it)
  const item = typeof b.item === 'string' && /^[A-Za-z0-9 ',-]{2,60}$/.test(b.item.trim()) ? b.item.trim().replace(/\s+/g, ' ') : null
  if (!item) throw new MilestoneError(400, 'Bad item name')
  if (!BANDS.includes(b.band)) throw new MilestoneError(400, 'Bad value')
  const name = safeName(b.name)
  return { item, band: b.band, game: b.game, league, name }
}

export function dropLine (row) {
  if (!BANDS.includes(row.band)) return null
  const who = safeName(row.name) ? `**${safeName(row.name)}**` : 'A player'
  return `- ${who} found **${row.item}** (${row.band === '100+' ? '100+' : row.band.replace('-', ' to ')} divine) · ${row.game === 'poe2' ? 'PoE2' : 'PoE1'}, ${row.league}`
}

export async function queueDrop (db, account, raw, nowMs) {
  const r = cleanDrop(raw)
  const now = Math.floor(nowMs / 1000)
  const since = now - 86400
  const n = await db.prepare('SELECT COUNT(*) AS n FROM drops WHERE account = ? AND at > ?').bind(account, since).first()
  if (Number(n?.n ?? 0) >= DROPS_PER_DAY) throw new MilestoneError(429, 'Enough drop posts for today')
  const same = await db.prepare('SELECT id FROM drops WHERE account = ? AND item = ? AND at > ?').bind(account, r.item, since).first()
  if (same) return { queued: false, reason: 'already shared today' }
  await db.batch([
    db.prepare('INSERT INTO drops (account, item, band, game, league, name, status, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(account, r.item, r.band, r.game, r.league, r.name, 'queued', now),
    db.prepare('DELETE FROM drops WHERE at < ? AND status = ?').bind(now - KEEP_DAYS * 86400, 'queued')
  ])
  return { queued: true }
}

// /claim code:XXXX-XXXX in Discord: the Discord user id is kept only until the role is given
export async function claimRole (db, code, discordUserId) {
  const c = normaliseClaim(code)
  if (!c || !/^\d{1,25}$/.test(String(discordUserId))) return { ok: false, reason: 'bad code' }
  const hash = await sha256hex(c)
  // only once the post is up: the workflow posts a role milestone only for the league that is on
  // now, and clears the code otherwise (code review 30 Dec)
  const row = await db.prepare('SELECT id, mkey FROM milestones WHERE claim_hash = ? AND status = ?').bind(hash, 'posted').first()
  if (!row) return { ok: false, reason: 'unknown code' }
  const u = await db.prepare('UPDATE milestones SET claim_user = ?, claim_hash = NULL WHERE id = ? AND claim_hash = ?').bind(String(discordUserId), row.id, hash).run()
  if (!(u?.meta?.changes > 0)) return { ok: false, reason: 'unknown code' }
  return { ok: true, role: MILESTONES[row.mkey]?.role }
}
