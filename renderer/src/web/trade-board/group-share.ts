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

// youWant (22 Dec ideas #33): it's on your own shared Shopping list too, so you don't both buy one
export interface GroupWant { name: string, players: string[], youSell: boolean, youWant?: boolean }
// friends' still-needed items, merged by name; marks the ones on your Sell list
export function groupWants (lists: Array<SharedShopping & { player: string, own: boolean }>, g: 'poe1' | 'poe2', sellNames: string[]): GroupWant[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
  const selling = new Set(sellNames.map(norm))
  const mine = new Set(lists.filter(l => l.own && l.game === g).flatMap(l => l.names.map(norm)))
  const byName = new Map<string, GroupWant>()
  for (const l of lists) {
    if (l.own || l.game !== g) continue
    for (const n of l.names) {
      const k = norm(n)
      const w = byName.get(k) ?? { name: n, players: [], youSell: selling.has(k), youWant: mine.has(k) }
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

// backlog #40 (11 Dec 2026): weekly group recap. Each friend who opts in shares the
// totals of their own last 7 days of farming (Market → Farming's weekly card);
// Friends → Group adds them up. Money is in the game's own unit (chaos / exalted).
export interface SharedWeek { game: 'poe1' | 'poe2', league: string, maps: number, hours: number, profit: number, best: string, at: number }
const WEEK_MS = 7 * 86_400_000

export function readWeek (d: Record<string, unknown>): SharedWeek | null {
  const maps = Math.floor(num(d.maps))
  if (!maps) return null
  const profit = typeof d.profit === 'number' && Number.isFinite(d.profit) ? Math.max(-1e9, Math.min(1e9, d.profit)) : 0
  return { game: game(d.game), league: str(d.league, 60), maps: Math.min(maps, 100_000), hours: Math.min(num(d.hours), 168), profit, best: str(d.best, 40), at: num(d.at) }
}

export interface WeekRow extends SharedWeek { player: string, own: boolean, perHour: number }
export interface GroupWeek {
  rows: WeekRow[]
  maps: number
  hours: number
  profit: number
  // fun lines: who ran most maps, best per hour, top earner
  mostMaps: WeekRow | null
  bestPerHour: WeekRow | null
  topProfit: WeekRow | null
}

// this game (and league when both know it), shared in the last 7 days, most profit first
export function groupWeek (list: Array<SharedWeek & { player: string, own: boolean }>, g: 'poe1' | 'poe2', league: string, now: number): GroupWeek | null {
  const rows = list
    .filter(w => w.game === g && now - w.at < WEEK_MS && (!league || !w.league || w.league === league))
    .map(w => ({ ...w, perHour: w.hours > 0 ? w.profit / w.hours : 0 }))
    .sort((a, b) => b.profit - a.profit)
  if (!rows.length) return null
  const by = (f: (r: WeekRow) => number, min = 0) => {
    const r = rows.filter(x => f(x) > min).sort((a, b) => f(b) - f(a))[0]
    return rows.length > 1 && r ? r : null
  }
  return {
    rows,
    maps: rows.reduce((a, r) => a + r.maps, 0),
    hours: rows.reduce((a, r) => a + r.hours, 0),
    profit: rows.reduce((a, r) => a + r.profit, 0),
    mostMaps: by(r => r.maps),
    // per hour only counts with an hour or more of maps
    bestPerHour: by(r => r.hours >= 1 ? r.perHour : 0),
    topProfit: by(r => r.profit)
  }
}

// a few lines to paste in Discord
export function groupWeekText (w: GroupWeek, g: 'poe1' | 'poe2', money: (n: number) => string): string {
  const name = (r: WeekRow) => (r.own ? 'You' : r.player).replace(/[*_`~|>\\]/g, (c) => `\\${c}`)
  const lines = [`**Group week** (${g === 'poe2' ? 'PoE2' : 'PoE1'}): ${w.rows.length} player${w.rows.length === 1 ? '' : 's'}, ${w.maps} ${g === 'poe2' ? 'waystones' : 'maps'}, ${w.hours.toFixed(1)} h, ${money(w.profit)}`]
  for (const r of w.rows) lines.push(`${name(r)}: ${r.maps} in ${r.hours.toFixed(1)} h, ${money(r.profit)} (${money(r.perHour)}/h)${r.best ? `, mostly ${r.best}` : ''}`)
  if (w.mostMaps) lines.push(`Most ${g === 'poe2' ? 'waystones' : 'maps'}: ${name(w.mostMaps)}`)
  if (w.bestPerHour) lines.push(`Best per hour: ${name(w.bestPerHour)}`)
  return lines.join('\n')
}

export function hms (ms: number): string {
  if (!(ms > 0)) return '–'
  const m = Math.floor(ms / 60_000)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}

// 22 Dec idea 31: best drops wall. Each friend who opts in shares their top 5 drops
// of the league by value (Mapping → This session's drop counter, priced when counted).
export interface SharedDrops { game: 'poe1' | 'poe2', league: string, top: Array<{ name: string, value: number, count: number }>, at: number }

export function readDrops (d: Record<string, unknown>): SharedDrops | null {
  const top = (Array.isArray(d.top) ? d.top as unknown[] : []).flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>
    const name = str(o.name, 60)
    const value = num(o.value)
    return name && value > 0 ? [{ name, value: Math.min(value, 1e9), count: Math.max(1, Math.min(9999, Math.floor(num(o.count)) || 1)) }] : []
  }).slice(0, 5)
  if (!top.length) return null
  return { game: game(d.game), league: str(d.league, 60), top, at: num(d.at) }
}

export interface DropWallRow { player: string, own: boolean, name: string, value: number, count: number }

// Everyone's shared drops for this game and league, most valuable first (top 15)
export function dropsWall (list: Array<SharedDrops & { player: string, own: boolean }>, g: 'poe1' | 'poe2', league: string): DropWallRow[] {
  return list
    .filter(x => x.game === g && (!league || !x.league || x.league === league))
    .flatMap(x => x.top.map(t => ({ player: x.player, own: x.own, ...t })))
    .sort((a, b) => b.value - a.value || a.player.localeCompare(b.player))
    .slice(0, 15)
}

// 100 ideas #56: Learn → Start here progress, shared (opt-in) so friends can help a
// new player with the step they're on. Step ids only, plus the next step's name.
export interface SharedLearn { game: 'poe1' | 'poe2', char: string, done: string[], total: number, next: string, at: number }

const STEP_ID = /^[a-z0-9]{1,20}$/
export function readLearn (d: Record<string, unknown>): SharedLearn | null {
  const total = Math.min(50, Math.floor(num(d.total)))
  if (total < 1) return null
  const done = [...new Set((Array.isArray(d.done) ? d.done as unknown[] : []).filter((x): x is string => typeof x === 'string' && STEP_ID.test(x)))].slice(0, total)
  return { game: game(d.game), char: str(d.char, 40), done, total, next: done.length >= total ? '' : str(d.next, 80), at: num(d.at) }
}

export interface LearnRow extends SharedLearn { player: string, own: boolean }
// this game; who has the most steps left first (they may want a hand), then by name
export function learnRows (rows: LearnRow[], g: 'poe1' | 'poe2'): LearnRow[] {
  return rows.filter(r => r.game === g)
    .sort((a, b) => (a.done.length / a.total) - (b.done.length / b.total) || a.player.localeCompare(b.player))
}

// 100 ideas #69: group price watch. Each friend who opts in shares the items they watch
// in Market (this game and league) with their price alert lines on them; the group sees
// one list, and Watch adds an item to your own Watched list.
export interface WatchLine { dir: 'above' | 'below', value: number, unit: string }
export interface SharedWatchItem { ns: string, name: string, variant?: string, label: string, lines: WatchLine[] }
export interface SharedWatch { game: 'poe1' | 'poe2', league: string, items: SharedWatchItem[], at: number }

export function readWatch (d: Record<string, unknown>): SharedWatch | null {
  const items = (Array.isArray(d.items) ? d.items as unknown[] : []).flatMap((x): SharedWatchItem[] => {
    const o = (x ?? {}) as Record<string, unknown>
    const ns = str(o.ns, 20)
    const name = str(o.name, 80)
    if (!/^[A-Z_]{2,20}$/.test(ns) || !name) return []
    const lines = (Array.isArray(o.lines) ? o.lines as unknown[] : []).flatMap((l): WatchLine[] => {
      const r = (l ?? {}) as Record<string, unknown>
      const value = num(r.value)
      const unit = str(r.unit, 10)
      return (r.dir === 'above' || r.dir === 'below') && value > 0 && ['chaos', 'div', 'exalted'].includes(unit) ? [{ dir: r.dir, value: Math.min(value, 1e7), unit }] : []
    }).slice(0, 4)
    const variant = str(o.variant, 60)
    return [{ ns, name, ...(variant ? { variant } : {}), label: str(o.label, 100) || name, lines }]
  }).slice(0, 50)
  if (!items.length) return null
  return { game: game(d.game), league: str(d.league, 60), items, at: num(d.at) }
}

export interface GroupWatchRow extends SharedWatchItem { key: string, players: Array<{ player: string, own: boolean, lines: WatchLine[] }> }
// one row per item (this game and league), watched by most first
export function groupWatchRows (list: Array<SharedWatch & { player: string, own: boolean }>, g: 'poe1' | 'poe2', league: string): GroupWatchRow[] {
  const by = new Map<string, GroupWatchRow>()
  for (const w of list) {
    if (w.game !== g || (league && w.league && w.league !== league)) continue
    for (const it of w.items) {
      const key = `${it.ns}|${it.name}|${it.variant ?? ''}`
      const row = by.get(key) ?? { ...it, key, lines: [], players: [] }
      row.players.push({ player: w.player, own: w.own, lines: it.lines })
      by.set(key, row)
    }
  }
  return [...by.values()].sort((a, b) => b.players.length - a.players.length || a.label.localeCompare(b.label))
}

export function watchLineText (l: WatchLine): string {
  return `${l.dir} ${l.value} ${l.unit === 'div' ? 'div' : l.unit}`
}
