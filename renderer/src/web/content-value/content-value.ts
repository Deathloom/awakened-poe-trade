// Deathloom fork (Content value, 3 Dec 2026): "what is this content worth to farm,
// and how do I get it". A generic, data-driven list per game: each content (Ultimatum
// first; Heist, Expedition, Sanctum… later) is one ContentDef of rows, every row a
// reward and what it costs, priced live with poe.ninja and sorted by profit.
// Adding a content = adding a ContentDef to CONTENT_TABLES (no new UI).
// Pure logic, unit-tested in tests/content-value.test.mjs.
import type { Game } from '@ipc/game'
import { ULTIMATUM_CONTENT } from './ultimatum'
import { DELIRIUM_POE1, DELIRIUM_POE2 } from './delirium'
import { BREACH_CONTENT, BREACH_CONTENT_POE2 } from './breach'

export interface ContentItem {
  name: string
  qty: number
}

export interface ContentRow {
  id: string
  label: string
  // a tier / grade the player can see on the item (e.g. "200% more Monster Life")
  tier?: string
  // what you get; [] = no fixed item (e.g. a mirrored copy of your own rare)
  reward: ContentItem[]
  // what it costs on top of running the content (sacrifice, entry fee…)
  cost: ContentItem[]
  // cost the table can't price because it changes per item (shown, not counted)
  costNote?: string
  // value the table can't price (shown instead of a number)
  rewardNote?: string
  // how to get this row: where it drops, which area level / tier, where the cost item comes from
  howTo: string
}

export interface ContentDef {
  id: string
  name: string
  game: Game
  // one line on the mechanic and how to farm it
  summary: string
  // general steps to farm it (atlas, threads, where to run it)
  farm: string[]
  sources: Array<{ label: string, url: string }>
  updated: string
  // footer tip after "Priced live with poe.ninja." (default: click a row)
  hint?: string
  rows: ContentRow[]
  // rows built from today's poe.ninja list (e.g. one per Delirium Orb), so new or
  // renamed items show up without a code change; appended after the fixed rows
  dynamicRows?: (items: readonly PriceLookup[]) => ContentRow[]
}

export const CONTENT_TABLES: Record<Game, ContentDef[]> = {
  poe1: [ULTIMATUM_CONTENT, BREACH_CONTENT, DELIRIUM_POE1],
  // PoE2's Trial of Chaos uses Inscribed Ultimatums as a key (no sacrifice / reward
  // trade), so Ultimatum has no PoE2 list.
  poe2: [BREACH_CONTENT_POE2, DELIRIUM_POE2]
}

export const POE2_NOTE = "Inscribed Ultimatum rewards are PoE1 only: in PoE2 an Inscribed Ultimatum is the key to the Trial of Chaos, with no sacrifice or set reward to price. PoE2 content lists come here once they're added."

export interface PriceLookup {
  ns: string
  name: string
  chaos: number
  variant?: string
  url?: string
  // poe.ninja category slug (delirium-orbs, liquid-emotions…), for dynamicRows
  category?: string
}

// cheapest poe.ninja line with this name (variants: 6-link, relic… cost more, so the
// cheapest is what a plain drop is worth); null = not listed
export function priceOf (name: string, items: readonly PriceLookup[]): PriceLookup | null {
  let best: PriceLookup | null = null
  for (const it of items) {
    if (it.name !== name) continue
    if (!best || it.chaos < best.chaos) best = it
  }
  return best
}

export interface ValuedRow extends ContentRow {
  // chaos; null = not priceable (note shown instead)
  rewardValue: number | null
  costValue: number | null
  profit: number | null
  // some item in the row has no poe.ninja price
  missing: string[]
  url?: string
}

function sum (list: ContentItem[], items: readonly PriceLookup[], missing: string[]): number | null {
  let total = 0
  for (const it of list) {
    const p = priceOf(it.name, items)
    if (!p) { missing.push(it.name); continue }
    total += p.chaos * it.qty
  }
  return list.length && missing.length === list.length ? null : total
}

export function valueRows (def: ContentDef, items: readonly PriceLookup[]): ValuedRow[] {
  const rows = def.dynamicRows ? [...def.rows, ...def.dynamicRows(items)] : def.rows
  return rows.map(row => {
    const missing: string[] = []
    const rewardValue = row.reward.length ? sum(row.reward, items, missing) : null
    const costValue = row.cost.length ? sum(row.cost, items, missing) : 0
    const profit = rewardValue == null || costValue == null ? null : rewardValue - costValue
    const first = row.reward[0] ? priceOf(row.reward[0].name, items) : null
    return { ...row, rewardValue, costValue, profit, missing, url: first?.url }
  })
}

export type ContentSort = 'profit' | 'reward' | 'name'

// priced rows by profit (best first), unpriced last in table order
export function sortContentRows (rows: ValuedRow[], sort: ContentSort): ValuedRow[] {
  const out = [...rows]
  if (sort === 'name') return out.sort((a, b) => a.label.localeCompare(b.label))
  const key = (r: ValuedRow) => sort === 'profit' ? r.profit : r.rewardValue
  return out.sort((a, b) => {
    const ka = key(a); const kb = key(b)
    if (ka == null && kb == null) return 0
    if (ka == null) return 1
    if (kb == null) return -1
    return kb - ka
  })
}

export function filterContentRows (rows: ValuedRow[], query: string): ValuedRow[] {
  const q = query.trim().toLowerCase()
  if (!q) return rows
  return rows.filter(r => [r.label, r.tier ?? '', r.howTo, ...r.reward.map(i => i.name), ...r.cost.map(i => i.name)]
    .some(s => s.toLowerCase().includes(q)))
}
