// Deathloom fork (W1): instant poe.ninja card. Pure logic only (no Vue, no
// imports) so tests/run.mjs can check it. Idea credit: guybnd/woke-poe-trade
// (MIT), rewritten for Orbhoarder; no code copied.
import { wholeNumber } from '../../format/numbers'

// "small" = the game's small trade unit: chaos in PoE1, exalted (or chaos,
// the player's pick) in PoE2. divRate = small units per Divine Orb.
export type SmallUnit = 'chaos' | 'exalted'

export interface InstantCardData {
  // what the hotkey checked, so a second press on the same item opens live offers
  key: string
  name: string
  icon: string
  unit: SmallUnit
  // price of one, in small units
  each: number
  divRate: number | undefined
  // how many the player has in the checked stack, and a full stack
  stack: number | null
  stackMax: number | null
  // poe.ninja's 7-day line: % change against the first day, null = no price that day
  graph: Array<number | null>
  url: string
}

export interface PriceText {
  // "34 c", "1.6 div", "281 per c"
  main: string
  // the other way round: "≈ 5 per div" or "= 245 c"
  sub: string | null
}

const UNIT_ABBR: Record<SmallUnit, string> = { chaos: 'c', exalted: 'ex' }

export function unitAbbr (unit: SmallUnit): string {
  return UNIT_ABBR[unit]
}

export function round (value: number): string {
  if (!Number.isFinite(value)) return '?'
  const abs = Math.abs(value)
  if (abs >= 100) return wholeNumber(value)
  if (abs >= 10) return String(Math.round(value))
  if (abs >= 1) return String(Number(value.toFixed(1)))
  return String(Number(value.toFixed(2)))
}

// Price of `small` small units as text. Under one small unit reads as how many
// one small unit buys; a divine or more reads in divines.
export function priceText (small: number, unit: SmallUnit, divRate: number | undefined): PriceText {
  const u = unitAbbr(unit)
  if (!(small > 0)) return { main: `0 ${u}`, sub: null }
  if (divRate && small >= divRate * 0.94) {
    return { main: `${round(small / divRate)} div`, sub: `= ${round(small)} ${u}` }
  }
  if (small < 1) {
    const per = 1 / small
    return {
      main: `${round(per)} per ${u}`,
      sub: divRate ? `${round(per * divRate)} per div` : null
    }
  }
  return {
    main: `${round(small)} ${u}`,
    sub: divRate ? `${round(divRate / small)} per div` : null
  }
}

// Worth of n items, for "Your 49 → 1.6 c" (never "per c": a total is a total)
export function totalText (n: number, each: number, unit: SmallUnit, divRate: number | undefined): string {
  const small = n * each
  if (divRate && small >= divRate * 0.94) return `${round(small / divRate)} div`
  return `${round(small)} ${unitAbbr(unit)}`
}

export interface Change {
  // % change over the line (last day against the first day with a price)
  percent: number
  // points for a sparkline, as price factors (1 = first day)
  points: number[]
}

function factors (graph: Array<number | null>): Array<number | null> {
  return graph.map(p => (p == null || !Number.isFinite(p)) ? null : 1 + p / 100)
}

export function weekChange (graph: Array<number | null>): Change | null {
  const points = factors(graph).filter((f): f is number => f != null && f > 0)
  if (points.length < 2) return null
  const percent = (points[points.length - 1] / points[0] - 1) * 100
  return { percent, points }
}

export interface FakeCheck {
  suspicious: boolean
  reason: string | null
}

// A thinly traded item can get a silly poe.ninja price for a day (a few
// listings at a joke price). Flag it when the last day jumped 5× or more over
// the day before, or 3× or more when poe.ninja had no price on 3+ of the days.
// A drop is not flagged: selling at a too-low price only costs the seller.
export function fakeCheck (graph: Array<number | null>): FakeCheck {
  const f = factors(graph)
  const known = f.filter((x): x is number => x != null && x > 0)
  if (known.length < 2) return { suspicious: false, reason: null }
  const gaps = f.length - known.length
  const jump = known[known.length - 1] / known[known.length - 2]
  if (jump >= 5) {
    return { suspicious: true, reason: `jumped ${round(jump)}× since the day before` }
  }
  if (gaps >= 3 && jump >= 3) {
    return { suspicious: true, reason: `jumped ${round(jump)}× and poe.ninja had no price on ${gaps} of the last ${f.length} days` }
  }
  return { suspicious: false, reason: null }
}

// Sparkline path in a w×h box (own drawing, no chart library)
export function sparkPath (points: number[], w: number, h: number): string {
  if (points.length < 2) return ''
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = (max - min) || 1
  return points.map((p, i) => {
    const x = (i / (points.length - 1)) * w
    const y = h - ((p - min) / span) * h
    return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
}

export interface Rect { x: number, y: number, width: number, height: number }

// Where the card goes: just right of the mouse pointer (left of it near the
// right edge), kept on screen. All in CSS pixels of the overlay window.
export function cardRect (pointer: { x: number, y: number }, view: { width: number, height: number }, size: { width: number, height: number }, gap: number): Rect {
  let x = pointer.x + gap
  if (x + size.width > view.width) x = pointer.x - gap - size.width
  x = Math.max(0, Math.min(x, view.width - size.width))
  let y = pointer.y - size.height / 3
  y = Math.max(0, Math.min(y, view.height - size.height))
  return { x, y, width: size.width, height: size.height }
}
