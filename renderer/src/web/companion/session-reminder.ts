// Deathloom fork (22 Dec ideas, #15): optional break reminder. Off by default; set in
// This session's ⋯ menu (1 to 4 hours of play). The overlay window, which reads
// Client.txt for as long as Orbhoarder runs, checks it after each batch of log lines:
// once you have played that long in one session (AFK time left out) it adds a line to
// Recent alerts and shows a Windows notification, then again after each further span.
// Per PC, both games. Pure apart from storage (tested in tests/session-reminder.test.mjs).
import { logNotice } from '../notice-log/notice-log'
import { sessionAfkMs, type PlaySession } from './play-session'

export const REMINDER_KEY = 'deathloom.session-reminder.v1'
export const REMINDER_HOURS = [0, 1, 2, 3, 4] as const
const H = 3600_000

export interface ReminderState { hours: number, start: number, shown: number }

export function parseReminder (raw: string | null): ReminderState {
  try {
    const v = JSON.parse(raw ?? 'null')
    const hours = Number(v?.hours)
    return {
      hours: (REMINDER_HOURS as readonly number[]).includes(hours) ? hours : 0,
      start: Number.isFinite(v?.start) ? Number(v.start) : 0,
      shown: Number.isFinite(v?.shown) ? Math.max(0, Math.floor(Number(v.shown))) : 0
    }
  } catch { return { hours: 0, start: 0, shown: 0 } }
}

// How many spans of `hours` were played in this session; a reminder is due when it
// is more than the ones already shown for the same session.
export function reminderDue (st: ReminderState, sessionStart: number, playedMs: number): { due: boolean, spans: number } {
  if (!st.hours) return { due: false, spans: 0 }
  const spans = Math.floor(Math.max(0, playedMs) / (st.hours * H))
  const shown = st.start === sessionStart ? st.shown : 0
  return { due: spans > shown, spans }
}

export function reminderText (playedMs: number): string {
  const h = Math.floor(playedMs / H)
  const m = Math.round((playedMs - h * H) / 60_000)
  return `You've played for ${h ? `${h} h` : ''}${h && m ? ' ' : ''}${m || !h ? `${m} min` : ''} this session. Time for a short break?`
}

export function loadReminder (): ReminderState {
  try { return parseReminder(localStorage.getItem(REMINDER_KEY)) } catch { return parseReminder(null) }
}
export function saveReminder (st: ReminderState) {
  try { localStorage.setItem(REMINDER_KEY, JSON.stringify(st)) } catch {}
}

// Called by the log reader after it saved the session.
export function checkSessionReminder (session: () => PlaySession, now = Date.now()) {
  const st = loadReminder()
  if (!st.hours) return
  const s = session()
  const played = Math.max(0, Math.min(now, s.lastAt) - s.start - sessionAfkMs(s, now))
  const { due, spans } = reminderDue(st, s.start, played)
  if (!due) return
  saveReminder({ hours: st.hours, start: s.start, shown: spans })
  const text = reminderText(played)
  logNotice('session', text)
  try {
    if (typeof Notification !== 'undefined') {
      const n = new Notification('Orbhoarder: break reminder', { body: text, silent: false })
      n.onclick = () => { n.close() }
    }
  } catch {}
}
