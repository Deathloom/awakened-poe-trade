// Deathloom fork (N12, N14): what you share with your build-sharing group, and
// reading what friends share. Race card: your character's league progress from
// Client.txt (level, campaign time, deaths). Shopping list: the uniques and gems
// your build still needs. Both off until you turn them on (Friends → Group).
// Pure (tested in tests/group-share.test.mjs).

export interface RaceCard {
  game: 'poe1' | 'poe2'
  league: string
  char: string
  cls: string
  level: number
  // campaign time so far (ms), deaths, reached maps
  campaignMs: number
  deaths: number
  endgame: boolean
  // when this character started (first line seen)
  startAt: number
  at: number
}
export interface SharedShopping { game: 'poe1' | 'poe2', league: string, names: string[], at: number }

// eslint-disable-next-line no-control-regex
const str = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : ''
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0
const game = (v: unknown): 'poe1' | 'poe2' => v === 'poe2' ? 'poe2' : 'poe1'

export function readRace (d: Record<string, unknown>): RaceCard | null {
  const char = str(d.char, 40)
  const level = Math.min(100, Math.floor(num(d.level)))
  if (!char || level < 1) return null
  return {
    game: game(d.game),
    league: str(d.league, 60),
    char,
    cls: str(d.cls, 30),
    level,
    campaignMs: num(d.campaignMs),
    deaths: Math.floor(num(d.deaths)),
    endgame: d.endgame === true,
    startAt: num(d.startAt),
    at: num(d.at)
  }
}

export function readShopping (d: Record<string, unknown>): SharedShopping | null {
  if (!Array.isArray(d.names)) return null
  const names = d.names.map(n => str(n, 80)).filter(Boolean).slice(0, 100)
  return { game: game(d.game), league: str(d.league, 60), names, at: num(d.at) }
}

export interface RaceRow extends RaceCard { player: string, own: boolean }
// this game and league, highest level first (then fastest campaign)
export function raceTable (rows: RaceRow[], g: 'poe1' | 'poe2', league: string): RaceRow[] {
  return rows.filter(r => r.game === g && (!league || !r.league || r.league === league))
    .sort((a, b) => b.level - a.level || (a.campaignMs || Infinity) - (b.campaignMs || Infinity))
}

export interface GroupWant { name: string, players: string[], youSell: boolean }
// friends' still-needed items, merged by name; marks the ones on your Sell list
export function groupWants (lists: Array<SharedShopping & { player: string, own: boolean }>, g: 'poe1' | 'poe2', sellNames: string[]): GroupWant[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
  const selling = new Set(sellNames.map(norm))
  const byName = new Map<string, GroupWant>()
  for (const l of lists) {
    if (l.own || l.game !== g) continue
    for (const n of l.names) {
      const k = norm(n)
      const w = byName.get(k) ?? { name: n, players: [], youSell: selling.has(k) }
      if (!w.players.includes(l.player)) w.players.push(l.player)
      byName.set(k, w)
    }
  }
  return [...byName.values()].sort((a, b) => Number(b.youSell) - Number(a.youSell) || b.players.length - a.players.length || a.name.localeCompare(b.name))
}

// backlog #39 (11 Dec 2026): a status chip next to your name in Friends → Group,
// set by hand (nothing read from the game). Shared like the race card, so it
// reaches friends with the next Push / Pull; old ones fade out.
export type GroupStatus = 'ready' | 'trade' | 'afk'
export const GROUP_STATUSES: Array<{ id: GroupStatus, label: string, icon: string, hint: string }> = [
  { id: 'ready', label: 'Ready', icon: 'fa-check-circle', hint: 'Up for a group map, a carry or a trade now' },
  { id: 'trade', label: 'Need a trade', icon: 'fa-exchange-alt', hint: 'Looking to buy or sell with someone in the group' },
  { id: 'afk', label: 'AFK', icon: 'fa-moon', hint: 'Away for a while' }
]
// a status older than this is shown faded ("may be old"); older than STATUS_DROP_MS it is left out
export const STATUS_STALE_MS = 3 * 60 * 60_000
export const STATUS_DROP_MS = 24 * 60 * 60_000
export interface SharedStatus { game: 'poe1' | 'poe2', status: GroupStatus, note: string, at: number }

export function readStatus (d: Record<string, unknown>): SharedStatus | null {
  const status = GROUP_STATUSES.find(s => s.id === d.status)?.id
  if (!status) return null
  return { game: game(d.game), status, note: str(d.note, 60), at: num(d.at) }
}

export interface StatusRow extends SharedStatus { player: string, own: boolean, stale: boolean }
// this game, newest first; very old ones left out
export function statusList (rows: Array<SharedStatus & { player: string, own: boolean }>, g: 'poe1' | 'poe2', now: number): StatusRow[] {
  return rows.filter(r => r.game === g && now - r.at < STATUS_DROP_MS)
    .map(r => ({ ...r, stale: now - r.at > STATUS_STALE_MS }))
    .sort((a, b) => Number(b.own) - Number(a.own) || b.at - a.at)
}

export function hms (ms: number): string {
  if (!(ms > 0)) return '–'
  const m = Math.floor(ms / 60_000)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}
