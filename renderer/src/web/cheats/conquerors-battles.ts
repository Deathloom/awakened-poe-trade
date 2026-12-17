// Deathloom fork (17 Dec 2026, backlog item 1): Conquerors battle log.
// Every PoE2 Conquerors battle writes a line to Client.txt when its area is
// made ("Generating level 65 area "Conquerors_Docks" ..."). We note each one
// and time it until the next area is made (the next zone, hideout or map).
// Stored on this PC only (at most MAX_BATTLES); nothing is sent anywhere.
// Opening the stronghold on the Atlas logs nothing, so only battles count.

import { parseLogLine } from '../companion/game-log'

export interface Battle {
  code: string
  level: number
  // PC time the area was made
  start: number
  // time inside it (ms); null while it is the current area, 0 when it was
  // left open too long to count (AFK, game closed)
  ms: number | null
  // faction of your castle plan when the battle started (backlog item 3);
  // missing for battles from before this was kept or with no faction picked
  faction?: number
}

export interface BattleStore { battles: Battle[] }

export interface BattleSummary {
  code: string
  name: string
  runs: number
  // average of the timed runs (ms), null if none finished yet
  avgMs: number | null
  last: number
}

export const BATTLES_KEY = 'deathloom.conquerors-battles.v1'
export const BATTLES_EVENT = 'deathloom:conquerors-battles'
export const MAX_BATTLES = 300
// a "battle" longer than this was left open (AFK, game closed): not timed
const MAX_MS = 2 * 60 * 60 * 1000

export const isBattleArea = (code: string) => /^Conquerors_/i.test(code)

// "Conquerors_Village_Offense_Endgame_Story" -> "Village offense endgame story"
export function battleName (code: string): string {
  const words = code.replace(/^Conquerors_/i, '').split(/[_\s]+/).filter(Boolean)
  if (!words.length) return code
  const s = words.join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return s[0].toUpperCase() + s.slice(1)
}

// "2026/12/17 10:18:03 ..." (local time of the PC)
function lineTime (line: string): number | null {
  const m = line.match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)/)
  if (!m) return null
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untrusted stored value, every field checked below
function cleanBattle (b: any): Battle | null {
  if (!b || typeof b !== 'object' || typeof b.code !== 'string' || !isBattleArea(b.code) || b.code.length > 80) return null
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0) ? v : 0
  const ms = (typeof b.ms === 'number' && Number.isFinite(b.ms) && b.ms >= 0 && b.ms <= MAX_MS) ? b.ms : null
  const out: Battle = { code: b.code, level: n(b.level), start: n(b.start), ms }
  if (Number.isInteger(b.faction) && b.faction >= 0 && b.faction < 1000) out.faction = b.faction
  return out
}

export function parseBattles (raw: string | null): BattleStore {
  try {
    const v = JSON.parse(raw ?? '')
    const list = Array.isArray(v?.battles) ? v.battles : []
    return { battles: list.map(cleanBattle).filter((b: Battle | null): b is Battle => b != null).slice(-MAX_BATTLES) }
  } catch {
    return { battles: [] }
  }
}

export function loadBattles (): BattleStore {
  try { return parseBattles(localStorage.getItem(BATTLES_KEY)) } catch { return { battles: [] } }
}
export function saveBattles (s: BattleStore) {
  try {
    localStorage.setItem(BATTLES_KEY, JSON.stringify(s))
    window.dispatchEvent(new Event(BATTLES_EVENT))
  } catch {}
}

// Client.txt lines -> updated store (null: nothing changed)
export function applyBattleLines (start: BattleStore, lines: string[], lang: string, now = Date.now(), faction: number | null = null): BattleStore | null {
  let list: Battle[] | null = null
  for (const line of lines) {
    const ev = parseLogLine(line, lang, 'poe2')
    if (ev?.type !== 'area') continue
    const ts = lineTime(line) ?? now
    const cur: Battle[] = list ?? start.battles
    const open = cur.length ? cur[cur.length - 1] : null
    // the same line twice (a catch-up that overlaps): skip
    if (open && open.code === ev.code && open.start === ts) continue
    if (open && open.ms == null) {
      const ms = ts - open.start
      list ??= [...cur]
      list[list.length - 1] = { ...open, ms: ms >= 0 && ms <= MAX_MS ? ms : 0 }
    }
    if (isBattleArea(ev.code)) {
      list ??= [...cur]
      const b: Battle = { code: ev.code, level: ev.level, start: ts, ms: null }
      if (faction != null) b.faction = faction
      list.push(b)
    }
  }
  if (!list) return null
  return { battles: list.slice(-MAX_BATTLES) }
}

export function summariseBattles (s: BattleStore): BattleSummary[] {
  const by = new Map<string, Battle[]>()
  for (const b of s.battles) by.set(b.code, [...(by.get(b.code) ?? []), b])
  return [...by.entries()].map(([code, list]) => {
    const timed = list.map(b => b.ms).filter((ms): ms is number => ms != null && ms > 0)
    return {
      code,
      name: battleName(code),
      runs: list.length,
      avgMs: timed.length ? Math.round(timed.reduce((a, b) => a + b, 0) / timed.length) : null,
      last: Math.max(...list.map(b => b.start))
    }
  }).sort((a, b) => b.last - a.last)
}

export interface FactionResult {
  faction: number
  runs: number
  // timed runs that count toward the score
  timed: number
  // mean of (your time / your average for that battle): 0.9 = 10% faster
  pace: number | null
}

/** Fewest timed runs of a faction before its pace is shown. */
export const PACE_MIN_RUNS = 3

/**
 * Backlog item 3: how each faction you played does in your own battles.
 * Battles take different times, so each run is set against your average for
 * that same battle, and a faction's pace is the mean of those ratios. Only
 * battles you ran with two or more factions count toward pace, so a faction
 * isn't praised for only doing the short battles. Best pace first.
 */
export function factionResults (s: BattleStore): FactionResult[] {
  const withF = s.battles.filter((b): b is Battle & { faction: number } => b.faction != null)
  const timed = withF.filter(b => b.ms != null && b.ms > 0)
  const byCode = new Map<string, typeof timed>()
  for (const b of timed) byCode.set(b.code, [...(byCode.get(b.code) ?? []), b])
  const ratios = new Map<number, number[]>()
  for (const list of byCode.values()) {
    if (new Set(list.map(b => b.faction)).size < 2) continue
    const avg = list.reduce((a, b) => a + b.ms!, 0) / list.length
    for (const b of list) ratios.set(b.faction, [...(ratios.get(b.faction) ?? []), b.ms! / avg])
  }
  const factions = [...new Set(withF.map(b => b.faction))]
  return factions.map(f => {
    const r = ratios.get(f) ?? []
    return {
      faction: f,
      runs: withF.filter(b => b.faction === f).length,
      timed: r.length,
      pace: r.length >= PACE_MIN_RUNS ? r.reduce((a, b) => a + b, 0) / r.length : null
    }
  }).sort((a, b) => (a.pace ?? Infinity) - (b.pace ?? Infinity) || b.runs - a.runs)
}

/** 0.88 -> "12% faster than your average", 1.05 -> "5% slower ..." */
export function paceText (pace: number): string {
  const pct = Math.round((1 - pace) * 100)
  if (pct === 0) return 'about your average time'
  return pct > 0 ? `${pct}% faster than your average` : `${-pct}% slower than your average`
}

// "4 min 05 s", "1 h 02 min"
export function battleTime (ms: number | null): string {
  if (!ms) return 'not timed'
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, '0')} s`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
}
