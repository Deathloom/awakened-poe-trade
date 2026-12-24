// Deathloom fork (100 ideas #85): your own notes per league (and game), on a Dashboard
// panel. Plain text, this PC only, up to MAX_NOTE characters per league; the newest 10
// leagues are kept. Pure parts (tested in tests/league-notes.test.mjs).

export const LEAGUE_NOTES_KEY = 'orbhoarder-local.league-notes.v1'
export const MAX_NOTE = 5000
const MAX_LEAGUES = 10

export type LeagueNotes = Record<string, { text: string, at: number }>

export function parseLeagueNotes (raw: string | null): LeagueNotes {
  try {
    const v = JSON.parse(raw ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    const out: LeagueNotes = {}
    for (const [k, n] of Object.entries(v as Record<string, unknown>).slice(0, MAX_LEAGUES * 2)) {
      const o = n as { text?: unknown, at?: unknown } | null
      if (o && typeof o.text === 'string') out[k.slice(0, 80)] = { text: o.text.slice(0, MAX_NOTE), at: typeof o.at === 'number' ? o.at : 0 }
    }
    return out
  } catch { return {} }
}

// an empty note takes the league off; only the newest MAX_LEAGUES are kept
export function setLeagueNote (notes: LeagueNotes, league: string, text: string, at: number): LeagueNotes {
  const key = (league || 'No league').slice(0, 80)
  const next: LeagueNotes = Object.fromEntries(Object.entries(notes).filter(([k]) => k !== key))
  if (text.trim()) next[key] = { text: text.slice(0, MAX_NOTE), at }
  const keys = Object.keys(next).sort((a, b) => next[b].at - next[a].at)
  return Object.fromEntries(keys.slice(0, MAX_LEAGUES).map(k => [k, next[k]]))
}
