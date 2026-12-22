// Deathloom fork (20 Nov 2026): Market tools — build shopping list, sell list,
// farming profit, divine ratio / wallet and crafting costs. Pure logic only
// (tested in tests/logic.test.mjs); the panels live in Market*.vue.
// Prices are poe.ninja's (what the app already downloads); nothing here talks
// to GGG.

import type { NinjaListing } from '@/web/background/Prices'
import { trendOf } from './market-trends'
import { gameKey } from '../game-storage'

// ---- prices -----------------------------------------------------------------

// Cheapest poe.ninja listing for a name in one namespace (ITEM, UNIQUE, GEM…).
// Gems: corrupted variants ("20/20c") are skipped unless nothing else is listed.
export function cheapestByName (items: NinjaListing[], ns: string, name: string): NinjaListing | null {
  const want = name.trim().toLowerCase()
  let best: NinjaListing | null = null
  let bestCorrupt: NinjaListing | null = null
  for (const it of items) {
    if (it.ns !== ns || it.name.toLowerCase() !== want) continue
    const corrupt = ns === 'GEM' && /c$/i.test(it.variant ?? '')
    if (corrupt) {
      if (!bestCorrupt || it.chaos < bestCorrupt.chaos) bestCorrupt = it
    } else if (!best || it.chaos < best.chaos) best = it
  }
  return best ?? bestCorrupt
}

// Text for a premium stash tab / item note: "~price 3 divine" or "~price 45 chaos"
// (PoE2: "~price 45 exalted")
export function priceNote (chaos: number, divine: number | undefined, kind: '~price' | '~b/o' = '~price', unitWord = 'chaos'): string {
  if (divine && chaos >= divine) {
    const d = Math.round(chaos / divine * 10) / 10
    return `${kind} ${d} divine`
  }
  return `${kind} ${Math.max(1, Math.round(chaos))} ${unitWord}`
}

// Short hint from the 7-day trend: sell now, can wait, or steady
export type SellHint = { text: string, tone: 'sell' | 'wait' | 'flat' }
export function sellHint (item: NinjaListing | null): SellHint | null {
  if (!item) return null
  const t = trendOf(item)
  if (!t || t.days < 3) return null
  if (t.change <= -10 || t.recent <= -8) return { text: 'Falling: sell soon', tone: 'sell' }
  if (t.change >= 10 && t.fit >= 0.6 && t.recent >= 0) return { text: 'Rising: can wait', tone: 'wait' }
  return { text: 'Steady', tone: 'flat' }
}

// Deathloom fork (PoE2 parity P2): the same trend read the other way, for a buy list.
// tone 'sell' = act now (it's rising), 'wait' = it's getting cheaper
export function buyHint (item: NinjaListing | null): SellHint | null {
  const h = sellHint(item)
  if (!h || h.tone === 'flat') return h
  return h.tone === 'sell' ? { text: 'Falling: can wait', tone: 'wait' } : { text: 'Rising: buy soon', tone: 'sell' }
}

// ---- build shopping list ----------------------------------------------------

export interface ShopGear { slot: string, name: string, unique: boolean, owned: boolean, id?: string }
export interface ShopGem { name: string, level?: number, quality?: number, enabled: boolean }
export interface ShopRow {
  kind: 'unique' | 'gem' | 'rare'
  key: string
  label: string
  slots: string[]
  // the build's gear slots behind this row (ShopGear.id), for mods and Trade buttons
  ids: string[]
  owned: boolean
  listing: NinjaListing | null
}
export interface ShopList {
  rows: ShopRow[]
  total: number
  missing: number
  rares: number
  // 22 Dec ideas #20: the whole build (ticked rows too), uniques and gems at poe.ninja; rares not counted
  whole: number
}

// One row per unique (slots merged), one per gem name; rares are counted only
// (their price depends on the rolls: use the Build panel's Trade buttons).
export function shoppingList (gear: ShopGear[], gems: ShopGem[], items: NinjaListing[], ownedGems: Set<string> = new Set()): ShopList {
  const rows = new Map<string, ShopRow>()
  let rares = 0
  for (const g of gear) {
    // Deathloom fork (Gerhard 20 Nov 2026): rares get a row too (mods + Trade
    // buttons in the panel); no price, so they stay out of the total
    if (!g.unique) {
      if (!g.owned) rares++
      const key = `r|${g.id ?? g.slot}`
      rows.set(key, { kind: 'rare', key, label: g.name, slots: [g.slot], ids: g.id ? [g.id] : [], owned: g.owned, listing: null })
      continue
    }
    const key = `u|${g.name.toLowerCase()}`
    const row = rows.get(key)
    if (row) {
      row.slots.push(g.slot)
      if (g.id) row.ids.push(g.id)
      row.owned = row.owned && g.owned
    } else {
      rows.set(key, { kind: 'unique', key, label: g.name, slots: [g.slot], ids: g.id ? [g.id] : [], owned: g.owned, listing: cheapestByName(items, 'UNIQUE', g.name) })
    }
  }
  for (const gem of gems) {
    if (!gem.enabled || !gem.name) continue
    const key = `g|${gem.name.toLowerCase()}`
    if (rows.has(key)) continue
    rows.set(key, { kind: 'gem', key, label: gem.name, slots: [], ids: [], owned: ownedGems.has(gem.name.toLowerCase()), listing: cheapestByName(items, 'GEM', gem.name) })
  }
  const list = [...rows.values()].sort((a, b) => Number(a.owned) - Number(b.owned) || (b.listing?.chaos ?? -1) - (a.listing?.chaos ?? -1))
  let total = 0
  let missing = 0
  let whole = 0
  for (const r of list) {
    // a unique in two slots (two rings) is bought twice
    if (r.kind !== 'rare' && r.listing) whole += r.listing.chaos * (r.kind === 'unique' ? Math.max(1, r.slots.length) : 1)
    if (r.owned || r.kind === 'rare') continue
    if (r.listing) total += r.listing.chaos
    else missing++
  }
  return { rows: list, total, missing, rares, whole }
}

// ---- sell list --------------------------------------------------------------

export interface SellEntry { ns: string, name: string, variant?: string, label: string, qty: number }
export const SELL_KEY = 'deathloom.sell-list.v1'

// Deathloom fork (PoE2 parity P2): the PoE2 Shopping tab is a buy list you fill in
// yourself (no PoB-PoE2 build to read yet); same entries, own key
export const BUY_KEY = 'deathloom.buy-list.v1'

export function loadSellList (key: string = SELL_KEY): SellEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(gameKey(key)) ?? '[]')
    return Array.isArray(v) ? v.filter(e => e && typeof e.name === 'string' && typeof e.ns === 'string').slice(0, 200) : []
  } catch { return [] }
}
export function saveSellList (list: SellEntry[], key: string = SELL_KEY) {
  try { localStorage.setItem(gameKey(key), JSON.stringify(list)) } catch {}
}
// 100 ideas #2: a trade went through where someone bought from you: the Sell list entry it
// names (whole words, "10 Chaos Orb" counts 10) loses that many; at 0 it comes off.
// The longest matching name wins ("Orb of Alteration" over "Alteration").
export function tickSold (list: SellEntry[], item: string): { list: SellEntry[], ticked: SellEntry | null, left: number } {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
  const text = ` ${norm(item)} `
  let hit: SellEntry | null = null
  for (const e of list) {
    const n = norm(e.name)
    if (n.length >= 3 && text.includes(` ${n} `) && (!hit || n.length > norm(hit.name).length)) hit = e
  }
  if (!hit) return { list, ticked: null, left: 0 }
  const m = item.trim().match(/^(\d+)\s+\D/)
  const qty = m ? Math.max(1, Math.min(99999, Number(m[1]))) : 1
  const left = Math.max(0, (hit.qty || 1) - qty)
  const next = left > 0 ? list.map(e => e === hit ? { ...e, qty: left } : e) : list.filter(e => e !== hit)
  return { list: next, ticked: hit, left }
}

export function sellTotal (list: SellEntry[], price: (e: SellEntry) => number | null): { chaos: number, missing: number } {
  let chaos = 0
  let missing = 0
  for (const e of list) {
    const p = price(e)
    if (p == null) missing++
    else chaos += p * Math.max(0, e.qty || 0)
  }
  return { chaos, missing }
}

// ---- farming profit ---------------------------------------------------------

export interface FarmRun {
  // seed|code|start: one map run
  id: string
  league?: string
  strategy: string
  mechanics: string[]
  loot: number
  cost: number
  ms: number
  at: number
  // 100 ideas #16, #20: the map's name and area level (runs saved since 22 Dec 2026)
  name?: string
  level?: number
}
export const FARM_RUNS_KEY = 'deathloom.farming-runs.v1'
export const FARM_STRATEGY_KEY = 'deathloom.farming-strategy.v1'
const MAX_RUNS = 2000

export function loadFarmRuns (): FarmRun[] {
  try {
    const v = JSON.parse(localStorage.getItem(gameKey(FARM_RUNS_KEY)) ?? '[]')
    return Array.isArray(v) ? v.filter(r => r && typeof r.id === 'string') : []
  } catch { return [] }
}
export function loadStrategy (): string {
  try { return (localStorage.getItem(FARM_STRATEGY_KEY) ?? '').slice(0, 60) } catch { return '' }
}
export function saveStrategy (s: string) {
  try { localStorage.setItem(FARM_STRATEGY_KEY, s.trim().slice(0, 60)) } catch {}
}

// ---- Deathloom fork (N9): what a strategy costs per map ------------------------
// Per strategy: the scarabs, fragments, map etc. you put in each map (poe.ninja priced
// when you set it up or open Farming) plus a typed extra. Runs of that strategy then
// count this cost instead of This session's single Cost/map.
export interface SetupItem { name: string, qty: number }
export interface StrategySetup {
  items: SetupItem[]
  // typed extra per map (e.g. the map itself), in chaos (PoE2: exalted)
  extra: number
  // cost per map at the last pricing
  chaos: number
  at: number
}
export const FARM_SETUPS_KEY = 'deathloom.farming-setups.v1'
export const MAX_SETUP_ITEMS = 12

export function readSetups (raw: string | null): Record<string, StrategySetup> {
  try {
    const v = JSON.parse(raw ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    const out: Record<string, StrategySetup> = {}
    type Loose = Record<string, unknown>
    for (const [k, x] of Object.entries(v as Record<string, Loose | null>).slice(0, 100)) {
      if (!x || typeof x !== 'object' || !k) continue
      const items = Array.isArray(x.items)
        ? (x.items as Array<Loose | null>).flatMap((i): SetupItem[] =>
            i && typeof i.name === 'string' && i.name.trim() && typeof i.qty === 'number' && Number.isFinite(i.qty) && i.qty > 0
              ? [{ name: i.name.slice(0, 80), qty: Math.min(1000, i.qty) }]
              : []).slice(0, MAX_SETUP_ITEMS)
        : []
      const num = (n: unknown) => Number.isFinite(n) && (n as number) >= 0 ? n as number : 0
      out[k.slice(0, 60)] = { items, extra: num(x.extra), chaos: num(x.chaos), at: num(x.at) }
    }
    return out
  } catch { return {} }
}
export function loadSetups (): Record<string, StrategySetup> {
  try { return readSetups(localStorage.getItem(gameKey(FARM_SETUPS_KEY))) } catch { return {} }
}
export function saveSetups (v: Record<string, StrategySetup>) {
  try { localStorage.setItem(gameKey(FARM_SETUPS_KEY), JSON.stringify(v)) } catch {}
}

// cost per map now; items without a price are listed in `missing` (not counted)
export function setupCost (setup: Pick<StrategySetup, 'items' | 'extra'>, price: (name: string) => number | null): { chaos: number, missing: string[] } {
  let chaos = setup.extra
  const missing: string[] = []
  for (const i of setup.items) {
    const p = price(i.name)
    if (p == null) missing.push(i.name)
    else chaos += p * i.qty
  }
  return { chaos: Math.round(chaos * 100) / 100, missing }
}

// Deathloom fork (22 Dec ideas, #14): the set's cost per map today against what it cost
// when you last changed it. null under DRIFT_MIN either way, or when something isn't priced.
export const DRIFT_MIN = 0.2
export function setupDrift (savedChaos: number, nowChaos: number, missing: number): { pct: number, up: boolean } | null {
  if (missing > 0 || !(savedChaos > 0) || !(nowChaos >= 0)) return null
  const change = (nowChaos - savedChaos) / savedChaos
  if (Math.abs(change) < DRIFT_MIN) return null
  return { pct: Math.round(Math.abs(change) * 100), up: change > 0 }
}

// Deathloom fork (backlog #25): break-even for a set. The loot a map needs to cover
// what goes in it, against what your own maps of this strategy brought on average.
// Under BREAK_EVEN_FEW maps the average is too shaky for a verdict.
export const BREAK_EVEN_FEW = 5
export const BREAK_EVEN_THIN = 1.2
export type BreakEvenVerdict = 'pays' | 'thin' | 'loses' | 'unknown'
export interface BreakEven {
  // loot a map needs to drop to pay for the set (= cost per map)
  need: number
  // your average loot per map with this strategy, and how many maps that is from
  loot: number | null
  maps: number
  // loot per 1 spent
  ratio: number | null
  verdict: BreakEvenVerdict
}
export function breakEven (cost: number, own: { lootPerMap: number, maps: number } | null | undefined): BreakEven {
  const need = Math.max(0, cost)
  const maps = own?.maps ?? 0
  const loot = own && maps > 0 && Number.isFinite(own.lootPerMap) ? own.lootPerMap : null
  const ratio = loot != null && need > 0 ? loot / need : null
  let verdict: BreakEvenVerdict = 'unknown'
  if (ratio != null && maps >= BREAK_EVEN_FEW) {
    verdict = ratio < 1 ? 'loses' : ratio < BREAK_EVEN_THIN ? 'thin' : 'pays'
  }
  return { need, loot, maps, ratio, verdict }
}

// Saved sets of other strategies to start this one from (presets), with a cost
export function otherSets (setups: Record<string, StrategySetup>, current: string): Array<{ name: string, items: number, chaos: number }> {
  const cur = current.trim()
  return Object.entries(setups)
    .filter(([k, v]) => k !== cur && (v.items.length > 0 || v.extra > 0))
    .map(([name, v]) => ({ name, items: v.items.length, chaos: v.chaos }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

// the cost a run of this strategy counts: its setup's, else This session's Cost/map
export function costOf (strategy: string | undefined, fallback: number, setups: Record<string, StrategySetup>): number {
  const s = strategy ? setups[strategy] : undefined
  return s && (s.items.length || s.extra > 0) ? s.chaos : fallback
}

// Map runs from a play session that count: finished (time spent) and loot typed in
export function runsFromSession (maps: Array<{ seed: string, code: string, start: number, ms: number, mechanics: string[], loot?: number, strategy?: string, league?: string, name?: string, level?: number }>,
  cost: number, league?: string, setups: Record<string, StrategySetup> = {}): FarmRun[] {
  return maps
    .filter(m => m.ms > 0 && m.loot != null)
    .map(m => ({
      id: `${m.seed}|${m.code}|${m.start}`,
      league: m.league ?? league,
      strategy: m.strategy || 'No strategy set',
      mechanics: m.mechanics,
      loot: m.loot ?? 0,
      cost: costOf(m.strategy, cost, setups),
      ms: m.ms,
      at: m.start,
      ...(m.name ? { name: m.name } : {}),
      ...(m.level ? { level: m.level } : {})
    }))
}

// Keep runs (newest win on the same id), capped
export function mergeRuns (old: FarmRun[], add: FarmRun[]): FarmRun[] {
  const byId = new Map(old.map(r => [r.id, r]))
  for (const r of add) byId.set(r.id, r)
  return [...byId.values()].sort((a, b) => a.at - b.at).slice(-MAX_RUNS)
}
export function archiveRuns (add: FarmRun[]) {
  if (!add.length) return
  try { localStorage.setItem(gameKey(FARM_RUNS_KEY), JSON.stringify(mergeRuns(loadFarmRuns(), add))) } catch {}
}

export interface FarmStat {
  name: string
  maps: number
  profit: number
  perMap: number
  perHour: number
  minutesPerMap: number
  // N9: average loot and cost per map, and loot per 1 spent (null: nothing spent)
  lootPerMap: number
  costPerMap: number
  returnRate: number | null
}

// Group by strategy (what the player typed) or by league mechanic seen in the map
export function farmingStats (runs: FarmRun[], by: 'strategy' | 'mechanic'): FarmStat[] {
  const groups = new Map<string, FarmRun[]>()
  for (const r of runs) {
    const keys = by === 'strategy' ? [r.strategy] : (r.mechanics.length ? r.mechanics : ['No mechanic seen'])
    for (const k of keys) {
      const g = groups.get(k) ?? []
      g.push(r)
      groups.set(k, g)
    }
  }
  return [...groups.entries()].map(([name, g]) => {
    const profit = g.reduce((a, r) => a + r.loot - r.cost, 0)
    const ms = g.reduce((a, r) => a + r.ms, 0)
    const loot = g.reduce((a, r) => a + r.loot, 0)
    const cost = g.reduce((a, r) => a + r.cost, 0)
    return {
      name,
      maps: g.length,
      lootPerMap: loot / g.length,
      costPerMap: cost / g.length,
      returnRate: cost > 0 ? loot / cost : null,
      profit,
      perMap: profit / g.length,
      perHour: ms > 0 ? profit / (ms / 3_600_000) : 0,
      minutesPerMap: ms / g.length / 60_000
    }
  }).sort((a, b) => b.perHour - a.perHour)
}

// Deathloom fork (22 Dec ideas, #10): juice return curve. Runs split by what went into
// each map (cost per map) into up to 4 groups of about equal size, with profit per hour
// for each, so you see where spending more per map stops paying. Needs JUICE_MIN runs
// with a cost and at least 2 different costs.
export const JUICE_MIN = 12
export interface JuiceStep { from: number, to: number, maps: number, perHour: number, perMap: number }
export function juiceCurve (runs: FarmRun[]): JuiceStep[] {
  const list = runs.filter(r => r.ms > 60_000 && Number.isFinite(r.cost) && r.cost >= 0 && Number.isFinite(r.loot)).sort((a, b) => a.cost - b.cost)
  if (list.length < JUICE_MIN || list[0].cost === list[list.length - 1].cost) return []
  const groups = Math.min(4, Math.floor(list.length / 3))
  const out: JuiceStep[] = []
  let i = 0
  for (let g = 0; g < groups; g++) {
    let end = Math.round(((g + 1) * list.length) / groups)
    // runs with the same cost stay in one group
    while (end < list.length && list[end].cost === list[end - 1].cost) end++
    const part = list.slice(i, end)
    if (!part.length) continue
    const ms = part.reduce((a, r) => a + r.ms, 0)
    const profit = part.reduce((a, r) => a + r.loot - r.cost, 0)
    out.push({ from: part[0].cost, to: part[part.length - 1].cost, maps: part.length, perHour: profit / (ms / 3_600_000), perMap: profit / part.length })
    i = end
    if (i >= list.length) break
  }
  return out.length >= 2 ? out : []
}

// Deathloom fork (Q19): farming strategy report. A weekly card (last 7 days vs the
// 7 before, best and worst strategy) and a nudge when the strategy you're on now
// earns clearly less per hour than it used to. Pure logic; runs are the same as above.

const DAY = 86_400_000
function perHourOf (runs: FarmRun[]): number {
  const ms = runs.reduce((a, r) => a + r.ms, 0)
  return ms > 0 ? runs.reduce((a, r) => a + r.loot - r.cost, 0) / (ms / 3_600_000) : 0
}

export interface WeekReport {
  maps: number
  hours: number
  profit: number
  perHour: number
  // the 7 days before (null when no maps then)
  prev: { maps: number, perHour: number } | null
  // per-hour change against the week before, as a fraction (0.12 = +12 %)
  change: number | null
  // strategies with at least minMaps maps this week, best per hour first
  strategies: FarmStat[]
  tip: string | null
}

export function weeklyReport (runs: FarmRun[], now: number, minMaps = 5): WeekReport | null {
  const week = runs.filter(r => r.at >= now - 7 * DAY && r.at <= now)
  if (!week.length) return null
  const before = runs.filter(r => r.at >= now - 14 * DAY && r.at < now - 7 * DAY)
  const perHour = perHourOf(week)
  const prev = before.length ? { maps: before.length, perHour: perHourOf(before) } : null
  const change = prev && prev.perHour > 0 && before.length >= minMaps && week.length >= minMaps
    ? (perHour - prev.perHour) / prev.perHour
    : null
  const strategies = farmingStats(week, 'strategy').filter(s => s.maps >= minMaps)
  let tip: string | null = null
  if (strategies.length >= 2) {
    const best = strategies[0]
    const worst = strategies[strategies.length - 1]
    if (best.perHour > 0 && worst.perHour < best.perHour * 0.8) {
      tip = `${best.name} earned the most per hour this week; ${worst.name} made ${Math.round((1 - worst.perHour / best.perHour) * 100)} % less.`
    }
  } else if (strategies.length < 1 && week.length >= minMaps) {
    tip = 'Name your strategy (Farming now) so the report can compare them.'
  }
  return {
    maps: week.length,
    hours: week.reduce((a, r) => a + r.ms, 0) / 3_600_000,
    profit: week.reduce((a, r) => a + r.loot - r.cost, 0),
    perHour,
    prev,
    change,
    strategies,
    tip
  }
}

export interface ProfitDrop {
  strategy: string
  // per hour over the last `recent` maps of this strategy
  recent: number
  // per hour over its earlier maps (last 14 days)
  usual: number
  // fraction lost, 0.4 = 40 % less
  drop: number
  maps: number
  // another strategy from the last 14 days that earns more than `recent`
  better: FarmStat | null
}

// Nudge: the current strategy's last `recentMaps` maps earn at least `threshold`
// less per hour than its earlier maps in the last 14 days. Needs enough maps on
// both sides so one bad map doesn't trigger it.
export function profitDrop (runs: FarmRun[], strategy: string, now: number,
  opts: { recentMaps?: number, baseMaps?: number, threshold?: number } = {}): ProfitDrop | null {
  const recentMaps = opts.recentMaps ?? 5
  const baseMaps = opts.baseMaps ?? 10
  const threshold = opts.threshold ?? 0.3
  const name = strategy.trim() || 'No strategy set'
  const window = runs.filter(r => r.at >= now - 14 * DAY && r.at <= now)
  const mine = window.filter(r => r.strategy === name).sort((a, b) => a.at - b.at)
  if (mine.length < recentMaps + baseMaps) return null
  const recentRuns = mine.slice(-recentMaps)
  const baseRuns = mine.slice(0, -recentMaps)
  const recent = perHourOf(recentRuns)
  const usual = perHourOf(baseRuns)
  if (usual <= 0) return null
  const drop = (usual - recent) / usual
  if (drop < threshold) return null
  const better = farmingStats(window.filter(r => r.strategy !== name), 'strategy')
    .find(s => s.maps >= recentMaps && s.perHour > recent) ?? null
  return { strategy: name, recent, usual, drop, maps: recentRuns.length, better }
}

// "Not now" on the nudge: hidden for that strategy until the next day
export const FARM_NUDGE_KEY = 'deathloom.farming-nudge.v1'
function dayOf (at: number) { return new Date(at).toDateString() }
export function nudgeDismissed (strategy: string, now: number): boolean {
  try { return localStorage.getItem(FARM_NUDGE_KEY) === `${dayOf(now)}|${strategy}` } catch { return false }
}
export function dismissNudge (strategy: string, now: number) {
  try { localStorage.setItem(FARM_NUDGE_KEY, `${dayOf(now)}|${strategy}`) } catch {}
}

// Deathloom fork (Q20): rare estimate from the cheapest trade listings like it.
// Trade site currency ids → poe.ninja names (chaos and divine handled by the caller)
export const TRADE_CURRENCY_NAMES: Record<string, string> = {
  exalted: 'Exalted Orb',
  alch: 'Orb of Alchemy',
  alt: 'Orb of Alteration',
  fusing: 'Orb of Fusing',
  chrome: 'Chromatic Orb',
  jewellers: "Jeweller's Orb",
  vaal: 'Vaal Orb',
  regal: 'Regal Orb',
  annul: 'Orb of Annulment',
  scour: 'Orb of Scouring',
  chance: 'Orb of Chance',
  blessed: 'Blessed Orb',
  gcp: "Gemcutter's Prism",
  mirror: 'Mirror of Kalandra',
  transmute: 'Orb of Transmutation',
  aug: 'Orb of Augmentation'
}
export interface RareEstimate { low: number, median: number, used: number }
// Median of the priced listings (in chaos); listings in a currency without a price are left out
export function rareEstimate (prices: Array<{ amount: number, currency: string }>,
  toChaos: (currency: string) => number | null): RareEstimate | null {
  const chaos = prices
    .filter(p => p.amount > 0)
    .map(p => { const r = toChaos(p.currency); return r == null ? null : p.amount * r })
    .filter((c): c is number => c != null && Number.isFinite(c))
    .sort((a, b) => a - b)
  if (!chaos.length) return null
  const mid = Math.floor(chaos.length / 2)
  const median = chaos.length % 2 ? chaos[mid] : (chaos[mid - 1] + chaos[mid]) / 2
  return { low: chaos[0], median, used: chaos.length }
}

// ---- crafting costs ---------------------------------------------------------

// Common crafting currency (poe.ninja names, ITEM namespace)
export const CRAFT_CURRENCY = [
  'Orb of Transmutation', 'Orb of Augmentation', 'Orb of Alteration', 'Regal Orb', 'Orb of Alchemy',
  'Chaos Orb', 'Exalted Orb', 'Divine Orb', 'Orb of Annulment', 'Orb of Scouring', 'Blessed Orb',
  'Chromatic Orb', "Jeweller's Orb", 'Orb of Fusing', 'Vaal Orb', 'Veiled Chaos Orb', 'Orb of Dominance',
  "Awakener's Orb", 'Eldritch Chaos Orb', 'Eldritch Exalted Orb', 'Orb of Conflict', 'Fracturing Orb',
  // 3.30.0d (Gerhard 20 Nov 2026: patch notes check)
  "Originator's Exalted Orb", 'Primordial Exalted Orb'
]
export interface CraftRow { name: string, count: number }
export const CRAFT_COST_KEY = 'deathloom.craft-cost.v1'

export function loadCraftRows (): CraftRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(CRAFT_COST_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter(r => r && typeof r.name === 'string').slice(0, 40) : []
  } catch { return [] }
}
export function saveCraftRows (rows: CraftRow[]) {
  try { localStorage.setItem(CRAFT_COST_KEY, JSON.stringify(rows)) } catch {}
}
export function craftTotal (rows: CraftRow[], price: (name: string) => number | null): { chaos: number, missing: string[] } {
  let chaos = 0
  const missing: string[] = []
  for (const r of rows) {
    if (!r.count) continue
    const p = r.name === 'Chaos Orb' ? 1 : price(r.name)
    if (p == null) missing.push(r.name)
    else chaos += p * r.count
  }
  return { chaos, missing }
}

// ---- divine ratio -----------------------------------------------------------

// Chaos per divine over the week (oldest first) from poe.ninja's % sparkline
export function divineSeries (divine: NinjaListing | null): number[] {
  const t = divine ? trendOf(divine) : null
  return t?.series ?? []
}
export function convert (amount: number, from: 'chaos' | 'div', divine: number | undefined): number | null {
  if (!divine || !Number.isFinite(amount)) return null
  return from === 'chaos' ? amount / divine : amount * divine
}

// ---- Deathloom fork (N6): league-start gear plan ----------------------------
// What to buy at each budget checkpoint: the build's still-needed priced items,
// cheapest first, grouped by how much you have spent in total once you have them.
// Checkpoints are parts of a divine (so they fit PoE1 chaos and PoE2 exalted).
export const BUDGET_STEPS = [0.02, 0.1, 0.3, 1, 3, 10]
export interface BudgetStep { upTo: number | null, items: Array<{ label: string, chaos: number }>, spent: number }

export function budgetPlan (items: Array<{ label: string, chaos: number }>, divine: number | undefined): BudgetStep[] {
  const div = divine && divine > 0 ? divine : 200
  const limits = BUDGET_STEPS.map(f => Math.round(f * div))
  const sorted = items.filter(i => i.chaos > 0).sort((a, b) => a.chaos - b.chaos)
  const steps: BudgetStep[] = [...limits.map(l => ({ upTo: l as number | null, items: [] as BudgetStep['items'], spent: 0 })), { upTo: null, items: [], spent: 0 }]
  let spent = 0
  for (const it of sorted) {
    spent += it.chaos
    const step = steps.find(s => s.upTo == null || spent <= s.upTo)!
    step.items.push(it)
    step.spent = spent
  }
  return steps.filter(s => s.items.length)
}
