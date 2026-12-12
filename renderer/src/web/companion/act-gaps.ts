// Deathloom fork (backlog #14, 12 Dec 2026): the per-act gap check on the level-up
// card. The campaign takes resistance away as you go (PoE1: -30% after Kitava in
// act 5, -60% after act 10; PoE2: -10% per act, -60% in endgame). Path of Building
// saves your resistances at the penalty set in its Configuration tab (-60% unless
// you changed it), so this works out what they are now and after the next penalty,
// and names the one to fix first. Read only; the stats are the active build's as
// last saved in Path of Building (the same profile Boss readiness uses).
// Pure: tests/act-gaps.test.mjs.
import type { Game } from '@ipc/game'

export type Ele = 'Fire' | 'Cold' | 'Lightning'
const ELES: Ele[] = ['Fire', 'Cold', 'Lightning']
export const RES_CAP = 75
// Path of Building's own default when the build doesn't set one (both games)
export const POB_DEFAULT_PENALTY = -60

export interface ResGap { ele: Ele, value: number }
export interface ActGaps {
  // under the cap with the penalty you have now (empty: all capped)
  now: ResGap[]
  // the next penalty, and what your resistances drop to there (null: none left, or not close yet)
  next: { label: string, penalty: number, gaps: ResGap[] } | null
  // the resistance to fix first (the lowest of now, else of next)
  first: Ele | null
}

const num = (v: unknown): number | undefined => typeof v === 'number' && Number.isFinite(v) ? v : undefined

// PoE1: what Kitava has taken so far
export function poe1Penalty (kitava: readonly string[] | undefined): number {
  if (kitava?.includes('merciless')) return -60
  if (kitava?.includes('cruel')) return -30
  return 0
}

// PoE2 (Path of Building PoE2's list): act 1 none, then -10% per act, endgame -60%
export function poe2Penalty (act: number | null, endgame: boolean): number {
  if (endgame) return -60
  if (act == null || act <= 1) return 0
  return Math.max(-50, -10 * (act - 1))
}

// the next penalty from where the character is, when it's close enough to plan for
// (PoE1: from act 4 for Kitava in act 5, from act 9 for act 10; PoE2: always the next act)
export function nextPenalty (game: Game, act: number | null, now: number, endgame: boolean): { label: string, penalty: number } | null {
  if (endgame || now <= -60) return null
  if (game === 'poe1') {
    if (now === 0) return act != null && act >= 4 ? { label: 'after Kitava in act 5 (-30%)', penalty: -30 } : null
    return act != null && act >= 9 ? { label: 'after Kitava in act 10 (-60%)', penalty: -60 } : null
  }
  if (act == null) return null
  const p = poe2Penalty(act + 1, false)
  return p < now ? { label: `in act ${act + 1} (${p}%)`, penalty: p } : null
}

// a resistance at another penalty: PoB's value (capped) plus what's over the cap,
// moved by the difference between the two penalties
export function resAt (stats: Record<string, number | undefined>, ele: Ele, pobPenalty: number, penalty: number): number | undefined {
  const v = num(stats[`${ele}Resist`])
  if (v == null) return undefined
  const over = v >= RES_CAP ? Math.max(0, num(stats[`${ele}ResistOverCap`]) ?? 0) : 0
  return Math.min(RES_CAP, v + over + (penalty - pobPenalty))
}

function gapsAt (stats: Record<string, number | undefined>, pobPenalty: number, penalty: number): ResGap[] {
  const out: ResGap[] = []
  for (const ele of ELES) {
    const r = resAt(stats, ele, pobPenalty, penalty)
    if (r != null && r < RES_CAP) out.push({ ele, value: Math.floor(r) })
  }
  return out.sort((a, b) => a.value - b.value)
}

// stats: PoB PlayerStat values; pobPenalty: the build's Configuration value (undefined:
// PoB's default); now: the penalty the character has; act: where it is (null: unknown)
export function actGaps (stats: Record<string, number | undefined> | null | undefined, game: Game, pobPenalty: number | undefined, now: number, act: number | null, endgame = false): ActGaps | null {
  if (!stats || !ELES.some(e => num(stats[`${e}Resist`]) != null)) return null
  const pob = pobPenalty ?? POB_DEFAULT_PENALTY
  const nowGaps = gapsAt(stats, pob, now)
  const n = nextPenalty(game, act, now, endgame)
  const next = n ? { ...n, gaps: gapsAt(stats, pob, n.penalty) } : null
  const first = nowGaps[0]?.ele ?? next?.gaps[0]?.ele ?? null
  return { now: nowGaps, next: next && next.gaps.length ? next : null, first }
}

export function hasGaps (g: ActGaps | null | undefined): boolean {
  return Boolean(g && (g.now.length || g.next))
}

// 'Fire 45%, Cold 60%'
export function fmtGaps (gaps: readonly ResGap[]): string {
  return gaps.map(g => `${g.ele} ${g.value}%`).join(', ')
}

// shown once per character and penalty step (not on every level)
const SHOWN_KEY = 'deathloom.act-gaps.shown.v1'
export function gapKey (char: string, now: number, next: number | null): string {
  return `${char}|${now}|${next ?? ''}`
}
export function gapShown (key: string): boolean {
  try { return (JSON.parse(localStorage.getItem(SHOWN_KEY) ?? '[]') as unknown[]).includes(key) } catch { return false }
}
export function markGapShown (key: string) {
  try {
    const list = (JSON.parse(localStorage.getItem(SHOWN_KEY) ?? '[]') as unknown[]).filter((x): x is string => typeof x === 'string' && x !== key)
    localStorage.setItem(SHOWN_KEY, JSON.stringify([...list, key].slice(-50)))
  } catch {}
}
