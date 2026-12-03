// Deathloom fork (Codex tools 1/3): Divine Orb re-roll odds.
//
// A Divine Orb re-rolls every value of an item's random (explicit) modifiers,
// each one uniformly within its tier range; implicits, enchants and fractured
// mods stay as they are. Given the advanced item text (Ctrl+Alt+C in game, which
// carries every value's range as `78(70-79)`), this works out the chance that one
// divine meets the targets you pick, how many divines that takes on average and
// for a wanted certainty, and what that costs at the poe.ninja Divine price.
//
// Idea credit: the Codex "Divine" calculator of Vlad-Linnik/awakened-poe-trade-loot-filter
// (MIT). Written fresh for Orbhoarder: own parser, own maths (with an
// "at least N of the ticked lines" rule instead of a formula box). Pure logic,
// tested in tests/divine-reroll.test.mjs. English item text only (like the
// rest of the price check's advanced-mod parsing for PoE2).

export interface Roll {
  value: number
  min: number
  max: number
  // smallest step between values (1 for whole numbers, 0.1 / 0.01 for decimals)
  step: number
}

export interface RerollLine {
  // stat text as shown in game (ranges taken out)
  text: string
  rolls: Roll[]
}

export interface RerollMod {
  // 'prefix' | 'suffix' | 'unique' (unique items' mods have no affix side) | 'other'
  kind: 'prefix' | 'suffix' | 'unique' | 'other'
  name?: string
  tier?: number
  crafted: boolean
  // fractured: a divine doesn't touch it
  locked: boolean
  lines: RerollLine[]
}

export interface RerollItem {
  name: string
  // corrupted / mirrored items can't be divined
  blocked?: 'corrupted' | 'mirrored'
  mods: RerollMod[]
}

const NUM = String.raw`[+-]?\d+(?:\.\d+)?`
// 78(70-79), -10(-15--5), 0.4(0.2-0.4), 1.5(1.2-1.8)
const RANGE_RE = new RegExp(String.raw`(${NUM})\((${NUM})-(${NUM})\)`, 'g')
const SEPARATOR = '--------'
const UNSCALABLE = ' — Unscalable Value'

function decimals (s: string): number {
  const dot = s.indexOf('.')
  return dot === -1 ? 0 : s.length - dot - 1
}

/** Every `value(min-max)` of one stat line; undefined when nothing on it rolls. */
export function parseRollLine (line: string): RerollLine | undefined {
  if (line.endsWith(UNSCALABLE)) line = line.slice(0, -UNSCALABLE.length)
  const rolls: Roll[] = []
  const text = line.replace(RANGE_RE, (_m, value: string, a: string, b: string) => {
    const lo = Math.min(Number(a), Number(b))
    const hi = Math.max(Number(a), Number(b))
    if (hi > lo) {
      const d = Math.max(decimals(value), decimals(a), decimals(b))
      rolls.push({ value: Number(value), min: lo, max: hi, step: Math.pow(10, -d) })
    }
    return value
  })
  return rolls.length ? { text, rolls } : undefined
}

/** `{ Fractured Prefix Modifier "Hale" (Tier: 3) — Life }` → what a divine does to it. */
export function classifyModHeader (header: string): Omit<RerollMod, 'lines'> | null {
  const inner = header.replace(/^\{\s*|\s*\}$/g, '').split('—')[0].trim()
  // implicits (incl. corruption / eldritch), enchants and other fixed lines: never re-rolled
  if (/implicit|enchant|scourge|crucible|allocated/i.test(inner)) return null
  const name = /"([^"]*)"/.exec(inner)?.[1]
  const tier = /\((?:Tier|Rank): (\d+)\)/.exec(inner)?.[1]
  const kind = /prefix/i.test(inner)
    ? 'prefix'
    : /suffix/i.test(inner)
      ? 'suffix'
      : /unique/i.test(inner) ? 'unique' : 'other'
  return {
    kind,
    name: name || undefined,
    tier: tier ? Number(tier) : undefined,
    crafted: /crafted/i.test(inner),
    locked: /fractured/i.test(inner)
  }
}

/** Advanced item text (Ctrl+Alt+C) → the mods a Divine Orb re-rolls. */
export function parseRerollItem (text: string): RerollItem {
  const lines = text.replaceAll('​', '').split(/\r?\n/).map(l => l.trimEnd())
  const sections: string[][] = [[]]
  for (const l of lines) {
    if (l === SEPARATOR) sections.push([])
    else if (l) sections[sections.length - 1].push(l)
  }
  const head = sections[0].filter(l => !/^(Item Class|Rarity):/.test(l))
  const item: RerollItem = { name: head.join(', '), mods: [] }
  for (const s of sections) {
    if (s.length === 1 && s[0] === 'Corrupted') item.blocked = 'corrupted'
    else if (s.length === 1 && s[0] === 'Mirrored') item.blocked ??= 'mirrored'
  }
  for (const s of sections) {
    let current: RerollMod | null = null
    let skipping = false
    for (const l of s) {
      if (l.startsWith('{') && l.endsWith('}')) {
        const info = classifyModHeader(l)
        skipping = info == null
        current = info ? { ...info, lines: [] } : null
        if (current) item.mods.push(current)
        continue
      }
      if (!current || skipping || l.startsWith('(')) continue
      const parsed = parseRollLine(l)
      if (parsed) current.lines.push(parsed)
    }
  }
  item.mods = item.mods.filter(m => m.lines.length)
  return item
}

export type Compare = 'atLeast' | 'atMost'

/** Every value of one roll, as integers in units of `step` (lo..hi). */
function units (r: Roll, step: number) {
  return { lo: Math.round(r.min / step), hi: Math.round(r.max / step) }
}

/** Chance that one uniform roll lands at/above (or at/below) `target`. */
export function rollChance (r: Roll, target: number, cmp: Compare): number {
  const { lo, hi } = units(r, r.step)
  const t = target / r.step
  const n = hi - lo + 1
  const EPS = 1e-6
  const good = cmp === 'atLeast'
    ? hi - Math.max(lo, Math.ceil(t - EPS)) + 1
    : Math.min(hi, Math.floor(t + EPS)) - lo + 1
  return Math.min(1, Math.max(0, good / n))
}

/**
 * Chance for one stat line. `each`: every value meets its own target.
 * `average`: the average of the line's values (e.g. "Adds 10 to 20" → the
 * average hit) meets one target; the values roll independently, so the
 * chance comes from the full distribution of their sum.
 */
export function lineChance (rolls: Roll[], targets: number[], cmp: Compare, average = false): number {
  if (!rolls.length) return 1
  if (!average || rolls.length === 1) {
    return rolls.reduce((p, r, i) => p * rollChance(r, targets[i] ?? r.value, cmp), 1)
  }
  const step = Math.min(...rolls.map(r => r.step))
  let dist = new Map<number, number>([[0, 1]])
  let total = 1
  for (const r of rolls) {
    const { lo, hi } = units(r, step)
    const stride = Math.max(1, Math.round(r.step / step))
    const next = new Map<number, number>()
    for (const [sum, ways] of dist) {
      for (let v = lo; v <= hi; v += stride) {
        next.set(sum + v, (next.get(sum + v) ?? 0) + ways)
      }
    }
    dist = next
    total *= Math.floor((hi - lo) / stride) + 1
  }
  const want = (targets[0] ?? 0) * rolls.length / step
  const EPS = 1e-6
  let good = 0
  for (const [sum, ways] of dist) {
    if (cmp === 'atLeast' ? sum >= want - EPS : sum <= want + EPS) good += ways
  }
  return good / total
}

/** Average range of a line's values, for the one-slider "average" target. */
export function averageRange (rolls: Roll[]): Roll {
  const n = rolls.length
  const step = Math.min(...rolls.map(r => r.step))
  return {
    value: rolls.reduce((s, r) => s + r.value, 0) / n,
    min: rolls.reduce((s, r) => s + r.min, 0) / n,
    max: rolls.reduce((s, r) => s + r.max, 0) / n,
    step: step / n
  }
}

/**
 * Chance that at least `need` of the independent lines (chances `ps`) succeed.
 * need = ps.length: all of them; need = 1: any of them.
 */
export function atLeastChance (ps: number[], need: number): number {
  if (need <= 0) return 1
  if (need > ps.length) return 0
  // dp[k] = chance that exactly k of the lines so far succeeded
  let dp = [1]
  for (const p of ps) {
    const next = new Array<number>(dp.length + 1).fill(0)
    dp.forEach((q, k) => {
      next[k] += q * (1 - p)
      next[k + 1] += q * p
    })
    dp = next
  }
  return dp.slice(need).reduce((s, q) => s + q, 0)
}

/** Average divines until it works (geometric). */
export function averageTries (p: number): number {
  return p > 0 ? 1 / p : Infinity
}

/** Divines to be `confidence` (0..1) sure of hitting at least once. */
export function triesFor (p: number, confidence: number): number {
  if (p <= 0) return Infinity
  if (p >= 1 || confidence <= 0) return p >= 1 ? 1 : 0
  if (confidence >= 1) return Infinity
  return Math.ceil(Math.log(1 - confidence) / Math.log(1 - p))
}

/** Chance of hitting at least once with `n` divines. */
export function chanceWith (p: number, n: number): number {
  if (n <= 0) return 0
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), n)
}

/** "12.3 %", "0.042 %", "< 0.0001 %" */
export function percentText (p: number): string {
  if (p >= 1) return '100 %'
  if (p <= 0) return '0 %'
  const v = p * 100
  if (v < 0.0001) return '< 0.0001 %'
  const digits = v >= 10 ? 1 : v >= 1 ? 2 : Math.min(6, 1 - Math.floor(Math.log10(v)) + 1)
  return `${Number(v.toFixed(digits))} %`
}
