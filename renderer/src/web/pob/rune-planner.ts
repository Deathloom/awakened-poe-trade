// Deathloom fork (P3, 3 Dec 2026): PoE2 rune / soul core planner. For each socketed
// item of the build, Path of Building works out what each socketed augment is worth
// (that socket emptied) and what each augment poe.ninja prices would do in the
// weakest socket instead. Ranked by PoB gain per 100 exalted, cheapest setup first.
// PoE1 has no item sockets for augments (runegrafts go on the passive tree).
import type { PobGearItem, PobRuneCompare } from '@ipc/types'
import { impactScore, MIN_GAIN, type UpgradeImpact } from './build-progress'

// poe.ninja (PoE2) categories that go into item sockets
export const RUNE_CATEGORIES = ['runes', 'soul-cores', 'idols'] as const

// what PoB can check per slot (it caps a request at 40 options too)
export const MAX_RUNE_NAMES = 200

export interface RunePrice { name: string, price: number }

// augments with a poe.ninja price, cheapest first (PoB keeps the ones that fit)
export function runeCandidates (listings: ReadonlyArray<{ category: string, name: string, chaos: number, variant?: string }>): RunePrice[] {
  const best = new Map<string, number>()
  for (const l of listings) {
    if (!(RUNE_CATEGORIES as readonly string[]).includes(l.category) || !(l.chaos > 0) || !l.name) continue
    const was = best.get(l.name)
    if (was == null || l.chaos < was) best.set(l.name, l.chaos)
  }
  return [...best].map(([name, price]) => ({ name, price }))
    .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name))
    .slice(0, MAX_RUNE_NAMES)
}

// build items with augment sockets, in the build's slot order
export function socketedItems (items: readonly PobGearItem[]): PobGearItem[] {
  return items.filter(i => (i.sockets ?? 0) > 0 && i.group !== 'swap')
}

// one compare's score (dps % + half the eHP %), 0 when PoB saw no change
export function compareScore (c: PobRuneCompare | undefined): UpgradeImpact {
  return impactScore(c ? [c] : []) ?? { dpsPct: 0, ehpPct: 0, score: 0, slot: c?.header ?? '' }
}

export interface SocketWorth {
  rune: string
  // what the build loses with this socket empty (positive = it helps)
  worth: number
}

// each socket's worth: emptying it is a loss, so the sign flips
export function socketWorths (runes: readonly string[], current: readonly PobRuneCompare[]): SocketWorth[] {
  return runes.map((rune, i) => ({
    rune,
    worth: rune === 'None' ? 0 : -compareScore(current[i]).score
  }))
}

// the socket to try options in: an empty one, else the one worth least (1-based)
export function weakestSocket (worths: readonly SocketWorth[]): number {
  let best = -1
  for (let i = 0; i < worths.length; i++) {
    if (worths[i].rune === 'None') return i + 1
    if (best < 0 || worths[i].worth < worths[best].worth) best = i
  }
  return best + 1
}

export interface RuneOption {
  name: string
  price: number
  impact: UpgradeImpact
  // gain per 100 exalted
  perHundred: number
}

// options that help, best gain per exalted first
export function rankRuneOptions (
  options: ReadonlyArray<PobRuneCompare & { name: string }>,
  prices: ReadonlyMap<string, number>
): RuneOption[] {
  const out: RuneOption[] = []
  for (const o of options) {
    const price = prices.get(o.name)
    if (price == null || !(price > 0)) continue
    const impact = compareScore(o)
    if (impact.score <= MIN_GAIN) continue
    out.push({ name: o.name, price, impact, perHundred: impact.score / Math.max(0.01, price) * 100 })
  }
  return out.sort((a, b) => b.perHundred - a.perHundred || a.price - b.price)
}

// the biggest gain regardless of price (shown when it isn't the best per exalted)
export function strongestOption (ranked: readonly RuneOption[]): RuneOption | null {
  let best: RuneOption | null = null
  for (const o of ranked) if (!best || o.impact.score > best.impact.score) best = o
  return best
}

export interface SlotRunePlan {
  item: PobGearItem
  worths: SocketWorth[]
  socket: number
  options: RuneOption[]
}

// across slots: each slot's best buy per exalted, best first
export function bestBuys (plans: readonly SlotRunePlan[], n = 5): Array<{ plan: SlotRunePlan, option: RuneOption }> {
  return plans
    .filter(p => p.options.length)
    .map(p => ({ plan: p, option: p.options[0] }))
    .sort((a, b) => b.option.perHundred - a.option.perHundred)
    .slice(0, n)
}
