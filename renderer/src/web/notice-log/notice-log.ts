// Deathloom fork (N18): recent alerts in one list, so a missed toast or callout
// isn't lost: trade whispers, price alerts, map warnings, PoB problems, friends'
// board matches and new patch notes. Kept in this PC's
// storage per game (shared by the windows), last 100 / 7 days. Nothing is sent.
// Pure apart from localStorage (tested in tests/notice-log.test.mjs).
import { gameKey } from '../game-storage'

export type NoticeKind = 'whisper' | 'priceAlert' | 'map' | 'health' | 'board' | 'patch' | 'session'
export interface Notice { at: number, kind: NoticeKind, text: string }

export const NOTICE_LOG_KEY = 'deathloom.notice-log.v1'
export const MAX_NOTICES = 100
export const NOTICE_KEEP_MS = 7 * 24 * 60 * 60 * 1000
// the same words again within this long are one notice
export const NOTICE_SAME_MS = 60_000
const KINDS: NoticeKind[] = ['whisper', 'priceAlert', 'map', 'health', 'board', 'patch', 'session']

export const NOTICE_LABELS: Record<NoticeKind, { label: string, icon: string }> = {
  whisper: { label: 'Trade whisper', icon: 'fa-comment-dollar' },
  priceAlert: { label: 'Price alert', icon: 'fa-bell' },
  map: { label: 'Map warning', icon: 'fa-skull-crossbones' },
  health: { label: 'Path of Building', icon: 'fa-heartbeat' },
  board: { label: "Friends' board", icon: 'fa-people-carry' },
  patch: { label: 'Patch notes', icon: 'fa-scroll' },
  // 22 Dec ideas #15: break reminder
  session: { label: 'Break reminder', icon: 'fa-hourglass-half' }
}

// eslint-disable-next-line no-control-regex
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)

export function parseNotices (raw: string | null, now = Date.now()): Notice[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    if (!Array.isArray(v)) return []
    return v.filter((n): n is Notice => !!n && typeof n.at === 'number' && typeof n.text === 'string' &&
      KINDS.includes(n.kind) && now - n.at <= NOTICE_KEEP_MS && n.at <= now + 60_000)
      .map(n => ({ at: n.at, kind: n.kind, text: oneLine(n.text) }))
      .filter(n => n.text)
      .slice(-MAX_NOTICES)
  } catch { return [] }
}

// list with one more (oldest first); null when it is a repeat or empty
export function addNotice (list: Notice[], kind: NoticeKind, text: string, now = Date.now()): Notice[] | null {
  const t = oneLine(text)
  if (!t) return null
  if (list.some(n => n.kind === kind && n.text === t && now - n.at < NOTICE_SAME_MS)) return null
  return [...list.filter(n => now - n.at <= NOTICE_KEEP_MS), { at: now, kind, text: t }].slice(-MAX_NOTICES)
}

function read (): string | null { try { return localStorage.getItem(gameKey(NOTICE_LOG_KEY)) } catch { return null } }
function write (list: Notice[]) { try { localStorage.setItem(gameKey(NOTICE_LOG_KEY), JSON.stringify(list)) } catch {} }

export function loadNotices (now = Date.now()): Notice[] {
  return parseNotices(read(), now)
}

// record one (reads the newest copy, so windows don't overwrite each other)
export function logNotice (kind: NoticeKind, text: string | null | undefined, now = Date.now()) {
  if (!text) return
  const next = addNotice(loadNotices(now), kind, text, now)
  if (next) write(next)
}

export function clearNotices () {
  write([])
}
