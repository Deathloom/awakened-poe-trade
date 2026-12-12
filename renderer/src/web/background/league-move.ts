// Deathloom fork (12 Dec 2026): move the price check off a league that has ended.
// GGG keeps a finished league on the trade league list for a while (PoE2 Early
// Access after 1.0 on 11 Dec 2026), so a copy that had it picked kept searching it
// and found nothing. poe.ninja's index-state lists finished leagues (oldEconomyLeagues,
// oldBuildLeagues) and current ones (economyLeagues); a bundled list covers poe.ninja
// being down. Pure (tested in tests/league-move.test.mjs).

const PERMANENT = /^(Standard|Hardcore|標準模式|專家模式)$/
const PRIVATE = /\(PL\d+\)$/

export interface LeagueKind { hc: boolean, ssf: boolean, ruthless: boolean }

export function leagueKind (id: string): LeagueKind {
  return {
    hc: /\bHC\b|Hardcore|專家/i.test(id),
    ssf: /\bSSF\b|Solo Self-Found/i.test(id),
    ruthless: /Ruthless|\bR\b/.test(id)
  }
}

// "HC SSF R Covens" → "Covens"
export function baseLeague (id: string): string {
  let s = id.trim()
  for (;;) {
    const next = s.replace(/^(Hardcore|HC|SSF|Solo Self-Found|Ruthless|R)\s+/i, '')
    if (next === s) return s
    s = next
  }
}

function namesOf (list: unknown): string[] {
  if (!Array.isArray(list)) return []
  const out: string[] = []
  for (const l of list) {
    const n = (l as { name?: unknown } | null)?.name
    if (typeof n === 'string' && n.length <= 60) out.push(n)
  }
  return out
}

export interface LeagueState { finished: Set<string>, current: Set<string> }

// base names of finished and current leagues; a name poe.ninja calls current is never finished
export function leagueState (index: unknown, fallbackFinished: readonly string[]): LeagueState {
  const o = index as { oldEconomyLeagues?: unknown, oldBuildLeagues?: unknown, economyLeagues?: unknown, buildLeagues?: unknown } | null
  const current = new Set([...namesOf(o?.economyLeagues), ...namesOf(o?.buildLeagues)].map(baseLeague))
  const finished = new Set([...namesOf(o?.oldEconomyLeagues), ...namesOf(o?.oldBuildLeagues), ...fallbackFinished].map(baseLeague))
  for (const c of current) finished.delete(c)
  return { finished, current }
}

function sameKind (a: LeagueKind, b: LeagueKind) {
  return a.hc === b.hc && a.ssf === b.ssf && a.ruthless === b.ruthless
}

// the league to move to, or null to stay. Only a finished challenge league moves,
// and only to a listed league of the same kind (hardcore, SSF, Ruthless) that hasn't ended.
export function leagueToMoveTo (selected: string | undefined, listed: readonly string[], state: LeagueState): string | null {
  if (!selected || PERMANENT.test(selected) || PRIVATE.test(selected)) return null
  const base = baseLeague(selected)
  if (!state.finished.has(base) || state.current.has(base)) return null
  const kind = leagueKind(selected)
  const candidates = listed.filter(id =>
    id !== selected && !PERMANENT.test(id) && !PRIVATE.test(id) &&
    sameKind(leagueKind(id), kind) && !state.finished.has(baseLeague(id)))
  if (!candidates.length) return null
  return candidates.find(id => state.current.has(baseLeague(id))) ?? candidates[0]
}
