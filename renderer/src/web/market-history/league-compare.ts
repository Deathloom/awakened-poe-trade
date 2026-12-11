// Deathloom fork (backlog #32): this league's price on day N against past leagues on
// their day N. poe.ninja keeps each league's daily exchange history (prices only),
// so one item is fetched per league on click, never in the background. Past league
// names: poe.ninja's own index (runtime) plus a bundled fallback list. Pure (tested
// in tests/league-compare.test.mjs).

export interface HistoryPoint { at: number, rate: number }

const DAY = 86_400_000

// bundled fallback: recent challenge leagues poe.ninja has history for (11 Dec 2026)
export const PAST_LEAGUES: Record<'poe1' | 'poe2', string[]> = {
  poe1: ['Allflame', 'Mirage', 'Keepers', 'Mercenaries'],
  poe2: ['Forbidden Rites', 'Runes of Aldur', 'Rise of the Abyssal']
}
export const MAX_PAST = 5

// challenge leagues only: no hardcore, SSF, Ruthless, private, events or Standard
export function isChallengeLeague (name: string): boolean {
  return !!name && !/hardcore|\bhc\b|ssf|solo self|ruthless|\(pl\d+\)|standard|qualifier|exilecon|event|race/i.test(name)
}

// poe.ninja's index-state: old economy / build league names, newest first as listed
export function pastLeaguesFrom (index: unknown, current: string, fallback: readonly string[]): string[] {
  const o = index as { oldEconomyLeagues?: unknown, oldBuildLeagues?: unknown } | null
  const names: string[] = []
  for (const list of [o?.oldEconomyLeagues, o?.oldBuildLeagues]) {
    if (!Array.isArray(list)) continue
    for (const l of list) {
      const n = (l as { name?: unknown } | null)?.name
      if (typeof n === 'string' && n.length <= 60 && isChallengeLeague(n)) names.push(n)
    }
  }
  return [...new Set([...names, ...fallback])].filter(n => n !== current)
}

// a details reply → points oldest first, in the given unit (chaos / exalted)
export function historyOf (json: unknown, unit: string): HistoryPoint[] {
  const pairs = (json as { pairs?: unknown } | null)?.pairs
  if (!Array.isArray(pairs)) return []
  const pair = pairs.find(p => (p as { id?: unknown } | null)?.id === unit) as { history?: unknown } | undefined
  if (!pair || !Array.isArray(pair.history)) return []
  const out: HistoryPoint[] = []
  for (const h of pair.history as Array<{ timestamp?: unknown, rate?: unknown } | null>) {
    const at = typeof h?.timestamp === 'string' ? Date.parse(h.timestamp) : NaN
    const rate = h?.rate
    if (Number.isFinite(at) && typeof rate === 'number' && Number.isFinite(rate) && rate > 0) out.push({ at, rate })
  }
  return out.sort((a, b) => a.at - b.at)
}

// price on day n of the league (day 0 = first day with a price); null past its end
export function onDay (points: readonly HistoryPoint[], n: number): number | null {
  if (!points.length || n < 0) return null
  const want = points[0].at + n * DAY
  if (want > points[points.length - 1].at + DAY / 2) return null
  let best: HistoryPoint | null = null
  for (const p of points) {
    if (p.at <= want + DAY / 2) best = p
    else break
  }
  return best?.rate ?? null
}

export function leagueDay (points: readonly HistoryPoint[], now: number): number {
  return points.length ? Math.max(0, Math.floor((now - points[0].at) / DAY)) : 0
}

export interface LeagueRow {
  league: string
  // price on the same league day, a week later, and at the end of the league
  day: number | null
  week: number | null
  end: number | null
  // % from day N to day N+7
  weekPct: number | null
  days: number
}

export function compareLeagues (current: { league: string, points: HistoryPoint[] }, past: ReadonlyArray<{ league: string, points: HistoryPoint[] }>, now: number): { day: number, now: number | null, rows: LeagueRow[] } {
  const day = leagueDay(current.points, now)
  const rows = past
    .filter(p => p.points.length > 0)
    .map(p => {
      const d = onDay(p.points, day)
      const w = onDay(p.points, day + 7)
      return {
        league: p.league,
        day: d,
        week: w,
        end: p.points[p.points.length - 1].rate,
        weekPct: d != null && w != null ? (w / d - 1) * 100 : null,
        days: Math.round((p.points[p.points.length - 1].at - p.points[0].at) / DAY) + 1
      }
    })
  const last = current.points[current.points.length - 1]
  return { day, now: last?.rate ?? null, rows }
}

// "Past leagues on this day: usually rose 20 % over the next week (3 of 3)"
export function weekHint (rows: readonly LeagueRow[]): string | null {
  const moves = rows.map(r => r.weekPct).filter((v): v is number => v != null)
  if (moves.length < 2) return null
  const up = moves.filter(v => v > 5).length
  const down = moves.filter(v => v < -5).length
  const mid = [...moves].sort((a, b) => a - b)[Math.floor(moves.length / 2)]
  if (up > moves.length / 2) return `In past leagues it usually rose over the next week (${up} of ${moves.length}, typical ${Math.round(mid)}%).`
  if (down > moves.length / 2) return `In past leagues it usually fell over the next week (${down} of ${moves.length}, typical ${Math.round(mid)}%).`
  return `In past leagues the next week was mixed (typical ${Math.round(mid)}%).`
}
