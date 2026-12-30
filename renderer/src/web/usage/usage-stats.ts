// Deathloom fork (backlog #43, 11 Dec 2026): local-only counts of which tabs and
// sub-tabs of the Orbhoarder window you open, per game, so later work goes where
// friends actually look. Kept in this PC's localStorage only: never sent anywhere,
// not in diagnostics, bug reports or a settings backup. Settings → Tab usage stats shows, copies, resets
// or switches it off. Pure (no Vue, no Config) so tests/usage-stats.test.mjs runs it.
import type { Game } from '@ipc/game'

// not 'deathloom.…' on purpose: Settings → Tools → Save backup copies every
// 'deathloom.' key, and these counts stay on this PC (a backup is shared with friends)
export const USAGE_KEY = 'orbhoarder-local.usage-stats.v1'
export const USAGE_OFF_KEY = 'deathloom.usage-stats.off'
// a key the app made can't grow the store without end
const MAX_KEYS = 400
const KEY_RE = /^(poe1|poe2):[a-z0-9-]{1,32}(\/[a-z0-9-]{1,32})?$/

export interface UsageStats {
  v: 1
  // first count (ms)
  since: number
  // 'poe1:market' (tab) or 'poe1:market/watched' (sub-tab) → opens
  counts: Record<string, number>
  // same keys → last opened (ms)
  last: Record<string, number>
}

export function emptyStats (now: number): UsageStats {
  return { v: 1, since: now, counts: {}, last: {} }
}

export function usageKey (game: Game, view: string, sub?: string): string {
  return sub ? `${game}:${view}/${sub}` : `${game}:${view}`
}

// a stored value read back (bad or foreign data gives an empty store)
export function parseStats (raw: string | null, now: number): UsageStats {
  if (!raw) return emptyStats(now)
  let o: unknown
  try { o = JSON.parse(raw) } catch { return emptyStats(now) }
  if (!o || typeof o !== 'object') return emptyStats(now)
  const r = o as Partial<UsageStats>
  const out = emptyStats(typeof r.since === 'number' && Number.isFinite(r.since) && r.since > 0 ? r.since : now)
  const counts = r.counts && typeof r.counts === 'object' ? r.counts : {}
  const last = r.last && typeof r.last === 'object' ? r.last : {}
  for (const k of Object.keys(counts)) {
    if (!KEY_RE.test(k) || Object.keys(out.counts).length >= MAX_KEYS) continue
    const n = (counts as Record<string, unknown>)[k]
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 1) continue
    out.counts[k] = Math.floor(n)
    const t = (last as Record<string, unknown>)[k]
    if (typeof t === 'number' && Number.isFinite(t)) out.last[k] = t
  }
  return out
}

// one more open of a tab (no sub) or of one of its sub-tabs. Returns a new object.
export function recordOpen (stats: UsageStats, game: Game, view: string, sub: string | undefined, now: number): UsageStats {
  const k = usageKey(game, view, sub)
  if (!KEY_RE.test(k)) return stats
  if (!(k in stats.counts) && Object.keys(stats.counts).length >= MAX_KEYS) return stats
  return {
    v: 1,
    since: stats.since,
    counts: { ...stats.counts, [k]: (stats.counts[k] ?? 0) + 1 },
    last: { ...stats.last, [k]: now }
  }
}

export interface UsageTabDef { key: string, label: string, subs: ReadonlyArray<{ id: string, label: string }> }
export interface UsageRow { key: string, label: string, count: number, last: number | null, subs: UsageRow[] }
export interface UsageSummary {
  rows: UsageRow[]
  never: string[]
  total: number
  since: number
}

// the game's tabs, most opened first, each with its sub-tabs (most opened first);
// never: tabs not opened once, and sub-tabs not opened of tabs that were ('Market → Bulk sell')
export function summarize (stats: UsageStats, game: Game, tabs: readonly UsageTabDef[]): UsageSummary {
  const never: string[] = []
  let total = 0
  const rows = tabs.map((t) => {
    const k = usageKey(game, t.key)
    const count = stats.counts[k] ?? 0
    total += count
    // a tab never opened is one entry (its sub-tabs with it)
    if (!count) never.push(t.label)
    const subs = t.subs.map((s) => {
      const sk = usageKey(game, t.key, s.id)
      const n = stats.counts[sk] ?? 0
      if (!n && count) never.push(`${t.label} → ${s.label}`)
      return { key: s.id, label: s.label, count: n, last: stats.last[sk] ?? null, subs: [] }
    }).sort((a, b) => b.count - a.count)
    return { key: t.key, label: t.label, count, last: stats.last[k] ?? null, subs }
  }).sort((a, b) => b.count - a.count)
  return { rows, never, total, since: stats.since }
}

export function agoText (then: number | null, now: number): string {
  if (then == null) return 'never'
  const m = Math.max(0, Math.round((now - then) / 60000))
  if (m < 60) return m <= 1 ? 'just now' : `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 36) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

// plain text to paste in Discord or a bug report (only what Settings shows)
export function usageText (s: UsageSummary, game: Game, now: number): string {
  const days = Math.max(1, Math.round((now - s.since) / 86400000))
  const lines = [`Orbhoarder tab use (${game === 'poe2' ? 'PoE2' : 'PoE1'}, last ${days} day${days === 1 ? '' : 's'}, ${s.total} opens)`]
  for (const r of s.rows) {
    if (!r.count) continue
    const subs = r.subs.filter(x => x.count).map(x => `${x.label} ${x.count}`).join(', ')
    lines.push(`- ${r.label}: ${r.count}${subs ? ` (${subs})` : ''}`)
  }
  if (s.never.length) lines.push(`Never opened: ${s.never.join(', ')}`)
  return lines.join('\n')
}

// ---- 22 Dec ideas #37: thumbs up / down on Dashboard panels ----------------------
// What you think of each panel, next to how often you open tabs. Local only, like the
// counts (not in backups: the key doesn't start with 'deathloom.').
export const VOTES_KEY = 'orbhoarder-local.panel-votes.v1'
// 100 ideas I7 (30 Dec 2026): the same thumbs on Learn guides, per game (gameKey)
export const GUIDE_VOTES_KEY = 'orbhoarder-local.guide-votes.v1'
export type Vote = 1 | -1
export type PanelVotes = Record<string, Vote>
const VOTE_ID = /^[a-z0-9-]{1,32}$/

export function parseVotes (raw: string | null): PanelVotes {
  const out: PanelVotes = {}
  try {
    const v = JSON.parse(raw ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out
    for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
      if (VOTE_ID.test(k) && (n === 1 || n === -1)) out[k] = n
    }
  } catch {}
  return out
}

// the same thumb again takes the vote back
export function castVote (votes: PanelVotes, id: string, v: Vote): PanelVotes {
  if (!VOTE_ID.test(id)) return votes
  const next: PanelVotes = Object.fromEntries(Object.entries(votes).filter(([k]) => k !== id))
  if (votes[id] !== v) next[id] = v
  return next
}

export function voteLists (votes: PanelVotes, label: (id: string) => string | undefined): { liked: string[], disliked: string[] } {
  const named = (want: Vote) => Object.entries(votes).filter(([, v]) => v === want).map(([id]) => label(id) ?? id).sort((a, b) => a.localeCompare(b))
  return { liked: named(1), disliked: named(-1) }
}
