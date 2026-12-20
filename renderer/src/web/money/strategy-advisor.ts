// Deathloom fork (Strategy advisor, 3 Dec 2026): which farming strategy makes the
// most currency for this player. Pure logic (tests/strategy-advisor.test.mjs).
//   estimate = (drops × poe.ninja price + divPerMap × divine − cost per map) × maps/hour
//   cost per map = perMap items + costDivPerMap × divine (PoE2 tablets, 4 Dec 2026)
//   yours    = the player's own Farming runs of that strategy, once it has 10+ maps
//   noFigure = no guide has a figure yet (20 Dec 2026): shown with no profit, sorted last,
//              never labelled, until the player's own runs give one
// Three labels instead of one score: Highest profit, Easiest good option (within
// 70 % of the best, lowest effort), Cheapest to start (startup + 10 maps of setup).
import type { StrategyDef, StrategyItem } from './strategy-table'

export const OWN_RUNS_MIN = 10
export const EASY_SHARE = 0.7
export const START_MAPS = 10
export type BuildLevel = StrategyDef['build']
const BUILD_RANK: Record<BuildLevel, number> = { any: 0, mid: 1, strong: 2 }

// the player's Farming numbers per strategy name (farmingStats rows)
export interface OwnStat { name: string, maps: number, perHour: number, perMap: number, costPerMap: number, minutesPerMap: number }

export type AdvisorLabel = 'best' | 'easy' | 'cheap'

export interface AdvisorRow {
  id: string
  name: string
  mechanic: string
  // null: one of the player's own strategies, not in the table
  effort: number | null
  build: BuildLevel | null
  // profit per map and per hour, cost per map, loot per map
  perMap: number
  perHour: number
  cost: number
  loot: number
  mapsPerHour: number
  // startup + START_MAPS maps of setup
  start: number
  // items without a poe.ninja price (not counted)
  missing: string[]
  // where the numbers come from
  basis: 'source' | 'guess' | 'yours'
  // the player's own maps of this strategy
  maps: number
  affordable: boolean | null
  labels: AdvisorLabel[]
  // no profit figure yet (perMap/perHour/loot are 0 and mean nothing)
  noFigure: boolean
  def: StrategyDef | null
}

export type PriceFn = (name: string) => number | null

export function itemsCost (items: StrategyItem[], price: PriceFn): { chaos: number, missing: string[] } {
  let chaos = 0
  const missing: string[] = []
  for (const i of items) {
    const p = price(i.name)
    if (p == null || !Number.isFinite(p)) missing.push(i.name)
    else chaos += p * i.qty
  }
  return { chaos, missing }
}

const norm = (s: string) => s.trim().toLowerCase()

export interface AdvisorInput {
  strategies: StrategyDef[]
  price: PriceFn
  // chaos (PoE2: exalted) per divine; null before prices load
  divine: number | null | undefined
  own: OwnStat[]
  // what the player can spend (Currency counter total); 0/undefined = unknown
  budget?: number
  // hide strategies the build can't handle
  build?: BuildLevel
}

export function adviseStrategies (input: AdvisorInput): AdvisorRow[] {
  const { strategies, price, divine, own, budget } = input
  const ownBy = new Map(own.map(s => [norm(s.name), s]))
  const max = BUILD_RANK[input.build ?? 'strong']
  const rows: AdvisorRow[] = []
  const used = new Set<string>()
  for (const def of strategies) {
    if (BUILD_RANK[def.build] > max) continue
    const setup = itemsCost(def.perMap, price)
    const drops = itemsCost(def.drops, price)
    const startup = itemsCost(def.startup, price)
    // a row with no figure yet counts no loot, so it needs no divine price for one
    const noFigureDef = def.noFigure === true
    // a lump in divines needs the divine price; without it the row has no value yet
    const lump = def.divPerMap && !noFigureDef ? (divine && divine > 0 ? def.divPerMap * divine : null) : 0
    // unpriced setup (PoE2 tablets) given in divines per map
    const extra = def.costDivPerMap ? (divine && divine > 0 ? def.costDivPerMap * divine : null) : 0
    if (extra) setup.chaos += extra
    const missing = [...new Set([...setup.missing, ...drops.missing, ...startup.missing, ...(lump == null || extra == null ? ['Divine Orb'] : [])])]
    const priced = def.drops.length - drops.missing.length > 0 || (lump ?? 0) > 0
    const mine = ownBy.get(norm(def.name))
    if (mine) used.add(norm(def.name))
    const yours = mine != null && mine.maps >= OWN_RUNS_MIN
    const noFigure = !yours && def.noFigure === true
    if (!priced && !yours && !noFigure) continue
    const loot = noFigure ? 0 : drops.chaos + (lump ?? 0)
    const cost = yours ? mine.costPerMap : setup.chaos
    const perMap = yours ? mine.perMap : noFigure ? 0 : loot - setup.chaos
    const mph = yours && mine.minutesPerMap > 0 ? 60 / mine.minutesPerMap : def.mapsPerHour
    const start = startup.chaos + START_MAPS * cost
    rows.push({
      id: def.id,
      name: def.name,
      mechanic: def.mechanic,
      effort: def.effort,
      build: def.build,
      perMap,
      perHour: yours ? mine.perHour : perMap * mph,
      cost,
      loot: yours ? mine.perMap + mine.costPerMap : loot,
      mapsPerHour: mph,
      start,
      missing,
      basis: yours ? 'yours' : def.basis,
      maps: mine?.maps ?? 0,
      affordable: budget && budget > 0 ? start <= budget : null,
      labels: [],
      noFigure,
      def
    })
  }
  // the player's own strategies that aren't in the table, once they have 10+ maps
  for (const s of own) {
    const k = norm(s.name)
    if (used.has(k) || s.maps < OWN_RUNS_MIN || !k || k === 'no strategy set') continue
    const mph = s.minutesPerMap > 0 ? 60 / s.minutesPerMap : 0
    const start = START_MAPS * s.costPerMap
    rows.push({
      id: `own:${k}`,
      name: s.name,
      mechanic: '',
      effort: null,
      build: null,
      perMap: s.perMap,
      perHour: s.perHour,
      cost: s.costPerMap,
      loot: s.perMap + s.costPerMap,
      mapsPerHour: mph,
      start,
      missing: [],
      basis: 'yours',
      maps: s.maps,
      affordable: budget && budget > 0 ? start <= budget : null,
      labels: [],
      noFigure: false,
      def: null
    })
  }
  rows.sort((a, b) => Number(a.noFigure) - Number(b.noFigure) || b.perHour - a.perHour)
  labelRows(rows)
  return rows
}

// unknown effort (own strategies) counts as middling
const effortOf = (r: AdvisorRow) => r.effort ?? 3

function labelRows (rows: AdvisorRow[]) {
  const good = rows.filter(r => r.perHour > 0 && !r.noFigure)
  if (!good.length) return
  const best = good[0]
  best.labels.push('best')
  const easy = good
    .filter(r => r.perHour >= best.perHour * EASY_SHARE)
    .sort((a, b) => effortOf(a) - effortOf(b) || b.perHour - a.perHour)[0]
  easy.labels.push('easy')
  // cheapest to start among those the player can afford (all, if none or no budget)
  const afford = good.filter(r => r.affordable !== false)
  const cheap = (afford.length ? afford : good).slice().sort((a, b) => a.start - b.start || b.perHour - a.perHour)[0]
  cheap.labels.push('cheap')
}

// the top 3 for the Mapping card: one per label first, then the best of the rest
export function topThree (rows: AdvisorRow[]): AdvisorRow[] {
  const out: AdvisorRow[] = []
  for (const l of ['best', 'easy', 'cheap'] as const) {
    const r = rows.find(x => x.labels.includes(l))
    if (r && !out.includes(r)) out.push(r)
  }
  for (const r of rows) {
    if (out.length >= 3) break
    if (!out.includes(r) && r.perHour > 0 && !r.noFigure) out.push(r)
  }
  return out.slice(0, 3)
}

export const LABEL_TEXT: Record<AdvisorLabel, string> = {
  best: 'Highest profit',
  easy: 'Easiest good option',
  cheap: 'Cheapest to start'
}
