// Deathloom fork (Q17, 27 Nov 2026): build progress in one view. Pure helpers
// for the Build progress panel: where you are in the levelling trees, which of
// the step's gems you have ticked, and which of the build's items you have
// ticked as "got it" (Build → Gear). Ticks are the same ones those panels set,
// so ticking here or there is one list.
import type { PobGearItem, PobPlan, PobPlanGem, PobPlanNode } from '@ipc/types'

// shared with PobNext / PobGems (gem ticks, per character) and PobGearBody (gear ticks)
export const GEM_TICKS_KEY = 'deathloom.gem-ticks.v1'
export const GEAR_OWNED_KEY = 'deathloom.gear-owned.v1'

export type GemTicks = Record<string, string[]>
// "<build>|<item set>" -> slot -> item id
export type GearOwned = Record<string, Record<string, string>>

function readJson<T extends object> (raw: string | null): T {
  try {
    const v = JSON.parse(raw ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {} as T
  } catch { return {} as T }
}
export function parseGemTicks (raw: string | null): GemTicks { return readJson<GemTicks>(raw) }
export function parseGearOwned (raw: string | null): GearOwned { return readJson<GearOwned>(raw) }

// a tick counts for the item it was set on (if the build's item changes, the tick goes)
export function gearItemId (item: Pick<PobGearItem, 'title' | 'name' | 'baseName'>): string {
  return `${item.title || item.name}|${item.baseName ?? ''}`
}
export function gearOwnedKey (buildName: string | undefined, itemSet: string | undefined): string {
  return `${buildName ?? ''}|${itemSet ?? ''}`
}
export function toggleGearOwned (all: GearOwned, key: string, item: PobGearItem): GearOwned {
  const was = all[key] ?? {}
  const on = was[item.slot] !== gearItemId(item)
  const next = Object.fromEntries(Object.entries(was).filter(([slot]) => slot !== item.slot))
  if (on) next[item.slot] = gearItemId(item)
  return { ...all, [key]: next }
}
export function toggleGemTick (all: GemTicks, owner: string, name: string): GemTicks {
  const list = new Set(all[owner] ?? [])
  if (list.has(name)) list.delete(name)
  else list.add(name)
  return { ...all, [owner]: [...list] }
}

export interface TreeProgress {
  // 1-based step and its name ("Level 30", or the final tree)
  step: number
  steps: number
  title: string
  taken: number
  total: number
  next: PobPlanNode[]
}

// pos: how far along plan.order you've stepped with the tree arrows (Deathloom
// fork, 27 Nov 2026: no automatic tracking from the game log or your level)
export function treeProgress (plan: PobPlan, pos: number, nextCount = 3): TreeProgress {
  const isTaken = (i: number) => i < pos
  const done = plan.order.reduce((n, _, i) => n + (isTaken(i) ? 1 : 0), 0)
  return {
    step: plan.phase,
    steps: plan.phases.length,
    title: plan.phases[plan.phase - 1]?.title ?? '',
    taken: done + plan.kept,
    total: plan.order.length + plan.kept,
    next: plan.order.filter((_, i) => !isTaken(i)).slice(0, nextCount)
  }
}

export interface GemProgress {
  have: number
  total: number
  // usable at this level and not ticked
  missing: PobPlanGem[]
  // one entry per gem name, lowest requirement first
  gems: PobPlanGem[]
}

export function gemProgress (gems: PobPlanGem[], ticked: readonly string[], level: number): GemProgress {
  const byName = new Map<string, PobPlanGem>()
  for (const g of gems) {
    const prev = byName.get(g.name)
    if (!prev || g.reqLevel < prev.reqLevel) byName.set(g.name, g)
  }
  const list = [...byName.values()].sort((a, b) => a.reqLevel - b.reqLevel || a.name.localeCompare(b.name))
  const have = new Set(ticked)
  return {
    have: list.filter(g => have.has(g.name)).length,
    total: list.length,
    missing: list.filter(g => g.reqLevel <= level && !have.has(g.name)),
    gems: list
  }
}

export interface GearProgress {
  have: number
  total: number
  items: Array<{ item: PobGearItem, owned: boolean }>
}

// weapon swap is left out: many builds keep a placeholder there
export function gearProgress (items: PobGearItem[], owned: Record<string, string> | undefined): GearProgress {
  const rows = items
    .filter(i => i.group !== 'swap')
    .map(item => ({ item, owned: owned?.[item.slot] === gearItemId(item) }))
  return { have: rows.filter(r => r.owned).length, total: rows.length, items: rows }
}

// one number for the header: each part counts the same
export function overallPercent (parts: Array<{ have: number, total: number } | null>): number | null {
  const shown = parts.filter((p): p is { have: number, total: number } => p != null && p.total > 0)
  if (!shown.length) return null
  return Math.round(shown.reduce((n, p) => n + Math.min(1, p.have / p.total), 0) / shown.length * 100)
}

// save and tell the other panels in this window too ('storage' events only reach other windows)
export function saveShared (key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { return }
  try { window.dispatchEvent(new StorageEvent('storage', { key })) } catch {}
}

// ---- Q18: upgrades ranked by Path of Building impact per chaos ----
// Candidates are the build's own items you haven't ticked; PoB compares each with
// your character file's gear ("vs character", like the price check). N1 below
// extends it to every slot (rares priced on the trade site on click).

export interface ImpactStat { stat: string, pct?: number }
export interface ImpactCompare { header: string, summary: ImpactStat[] }
export interface UpgradeImpact {
  dpsPct: number
  ehpPct: number
  // dps % + half the eHP % (one number to sort by)
  score: number
  slot: string
}

const DPS_STATS = ['MinionDPS', 'FullDPS', 'CombinedDPS']

// best slot of the compares (rings and jewels can go in more than one)
export function impactScore (compares: readonly ImpactCompare[] | undefined): UpgradeImpact | null {
  let best: UpgradeImpact | null = null
  for (const c of compares ?? []) {
    const pct = (key: string) => c.summary.find(s => s.stat === key && typeof s.pct === 'number' && Number.isFinite(s.pct))?.pct
    let dpsPct = 0
    for (const k of DPS_STATS) {
      const v = pct(k)
      if (v != null) { dpsPct = v; break }
    }
    const ehpPct = pct('TotalEHP') ?? 0
    const score = dpsPct + ehpPct / 2
    if (!best || score > best.score) best = { dpsPct, ehpPct, score, slot: c.header }
  }
  return best
}

export interface PricedUpgrade<T> {
  item: T
  chaos: number
  impact: UpgradeImpact
}

// score per 100 chaos, highest first; only items that help and have a price
export function perHundredChaos (u: PricedUpgrade<unknown>): number {
  return u.impact.score / Math.max(1, u.chaos) * 100
}
export function rankUpgrades<T> (list: Array<PricedUpgrade<T>>, n = 3): Array<PricedUpgrade<T>> {
  return list
    .filter(u => u.impact.score > 0.05 && u.chaos > 0)
    .sort((a, b) => perHundredChaos(b) - perHundredChaos(a) || a.chaos - b.chaos)
    .slice(0, n)
}

// the cheapest poe.ninja listing for a unique name (links / variants cost more)
export function cheapestUnique (listings: ReadonlyArray<{ ns: string, name: string, chaos: number }>, name: string): number | null {
  let min: number | null = null
  for (const l of listings) {
    if (l.ns !== 'UNIQUE' || l.name !== name || !(l.chaos > 0)) continue
    if (min == null || l.chaos < min) min = l.chaos
  }
  return min
}

// ---- N1 (30 Nov 2026): upgrade finder, one row per gear slot ----
// Every slot you haven't ticked: the build's item for it, PoB's gain against your
// character's item there, and its price. Uniques: cheapest on poe.ninja. Rares and
// magic: a trade estimate on click (Price, like Market → Shopping), never in the
// background. Ranked by gain per 100 chaos (PoE2: exalted). PoE1 and PoE2.

// each check is a full PoB calculation, one at a time
export const MAX_SLOT_CHECKS = 16
const GROUP_ORDER: Record<string, number> = { gear: 0, jewel: 1, abyss: 2, flask: 3 }
export function finderCandidates (rows: GearProgress['items']): PobGearItem[] {
  return rows
    .filter(r => !r.owned && r.item.group !== 'swap')
    .map(r => r.item)
    .sort((a, b) => (GROUP_ORDER[a.group] ?? 9) - (GROUP_ORDER[b.group] ?? 9))
    .slice(0, MAX_SLOT_CHECKS)
}

export interface SlotUpgrade<T> {
  item: T
  // null: PoB had nothing to compare it with
  impact: UpgradeImpact | null
  // null: no price yet (rares: Price; uniques: not on poe.ninja)
  chaos: number | null
  source?: 'ninja' | 'trade'
}
export interface SlotUpgrades<T> {
  // gains with a price, best gain per chaos first
  priced: Array<SlotUpgrade<T> & { chaos: number, impact: UpgradeImpact }>
  // gains without a price yet, biggest gain first
  unpriced: Array<SlotUpgrade<T> & { impact: UpgradeImpact }>
  // no gain over what you wear (or nothing to compare)
  noGain: Array<SlotUpgrade<T>>
}
export const MIN_GAIN = 0.05
export function sortSlotUpgrades<T> (list: ReadonlyArray<SlotUpgrade<T>>): SlotUpgrades<T> {
  const out: SlotUpgrades<T> = { priced: [], unpriced: [], noGain: [] }
  for (const u of list) {
    if (!u.impact || u.impact.score <= MIN_GAIN) out.noGain.push(u)
    else if (u.chaos != null && u.chaos > 0) out.priced.push(u as SlotUpgrades<T>['priced'][number])
    else out.unpriced.push(u as SlotUpgrades<T>['unpriced'][number])
  }
  out.priced = rankUpgrades(out.priced, out.priced.length) as SlotUpgrades<T>['priced']
  out.unpriced.sort((a, b) => b.impact.score - a.impact.score)
  return out
}
