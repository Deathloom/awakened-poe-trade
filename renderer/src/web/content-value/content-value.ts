// Deathloom fork (Content value, 3 Dec 2026): "what is this content worth to farm,
// and how do I get it". A generic, data-driven list per game: each content (Ultimatum
// first; Heist, Expedition, Sanctum… later) is one ContentDef of rows, every row a
// reward and what it costs, priced live with poe.ninja and sorted by profit.
// Adding a content = adding a ContentDef to CONTENT_TABLES (no new UI).
// Pure logic, unit-tested in tests/content-value.test.mjs.
import type { Game } from '@ipc/game'
import { ULTIMATUM_CONTENT } from './ultimatum'
import { DELIRIUM_POE1, DELIRIUM_POE2 } from './delirium'
import { BLIGHT_CONTENT } from './blight'
import { BREACH_CONTENT, BREACH_CONTENT_POE2 } from './breach'
import { ESSENCE_CONTENT_POE1, ESSENCE_CONTENT_POE2 } from './essence'
import { HEIST_CONTENT } from './heist'
import { EXPEDITION_CONTENT_POE1, EXPEDITION_CONTENT_POE2 } from './expedition'
import { LEGION_CONTENT } from './legion'
import { RITUAL_CONTENT_POE1, RITUAL_CONTENT_POE2 } from './ritual'
import { BESTIARY_CONTENT } from './bestiary'
import { BETRAYAL_CONTENT } from './betrayal'
import { HARVEST_CONTENT } from './harvest'
import { ABYSS_CONTENT_POE1, ABYSS_CONTENT_POE2 } from './abyss'
import { DELVE_CONTENT } from './delve'
import { INCURSION_CONTENT } from './incursion'
import { STRONGBOX_CONTENT } from './strongbox'
import { SOCKETABLES_CONTENT_POE2, TABLETS_CONTENT_POE2, TRIALS_CONTENT_POE2, CONQUERORS_CONTENT_POE2 } from './poe2-extras'
import { ITEM_KINDS, itemKindByName, itemKindOf, type ItemKind } from './item-kind'
import { wikiSourceOf, type WikiSources } from '../price-check/drop-info/wiki-content'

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
  // item type chip; default: from the first reward's poe.ninja category
  kind?: ItemKind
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
  // rows built from today's poe.ninja lists (e.g. every essence listed); used instead of rows
  // wiki: drop sources from the community wiki (null while loading or offline)
  rowsFor?: (items: readonly PriceLookup[], wiki: WikiSources | null) => ContentRow[]
  // rows made from a whole poe.ninja list (e.g. every Blighted map), top N by value:
  // for contents with too many items to list by hand (Blight, 3 Dec 2026)
  ninjaRows?: NinjaRowsSpec[]
}

export interface NinjaRowsSpec {
  // poe.ninja overview type (BlightedMap, BlightRavagedMap…), or several (unique lists)
  type: string | string[]
  // only names starting with this (e.g. "Replica ")
  prefix?: string
  top: number
  tier?: string
  howTo: string
}

export const CONTENT_TABLES: Record<Game, ContentDef[]> = {
  poe1: [ULTIMATUM_CONTENT, BREACH_CONTENT, BLIGHT_CONTENT, ESSENCE_CONTENT_POE1, DELIRIUM_POE1, LEGION_CONTENT, RITUAL_CONTENT_POE1, HEIST_CONTENT, EXPEDITION_CONTENT_POE1, BESTIARY_CONTENT, HARVEST_CONTENT, BETRAYAL_CONTENT, ABYSS_CONTENT_POE1, DELVE_CONTENT, INCURSION_CONTENT, STRONGBOX_CONTENT],
  // Delve and Incursion are PoE1 only; PoE2 strongboxes drop plain items (4 Dec 2026).
  // Bestiary, Harvest and Betrayal are PoE1 only (PoE2 has none of them, 3 Dec 2026).
  // PoE2's Trial of Chaos uses Inscribed Ultimatums as a key (no sacrifice / reward
  // trade), so Ultimatum has no PoE2 list.
  // PoE2 has no Legion (its Timeless splinters are "Not in game").
  // Wave 4 (12 Dec 2026): socketables, unique tablets and Sekhemas relics, from poe.ninja's lists.
  poe2: [BREACH_CONTENT_POE2, ESSENCE_CONTENT_POE2, DELIRIUM_POE2, RITUAL_CONTENT_POE2, EXPEDITION_CONTENT_POE2, ABYSS_CONTENT_POE2, SOCKETABLES_CONTENT_POE2, TABLETS_CONTENT_POE2, TRIALS_CONTENT_POE2, CONQUERORS_CONTENT_POE2]
}

export const POE2_NOTE = "Inscribed Ultimatum rewards are PoE1 only: in PoE2 an Inscribed Ultimatum is the key to the Trial of Chaos, with no sacrifice or set reward to price. PoE2 content lists come here once they're added."

export interface PriceLookup {
  ns: string
  name: string
  chaos: number
  variant?: string
  url?: string
  // poe.ninja category slug (delirium-orbs, liquid-emotions…), for rowsFor
  category?: string
  // poe.ninja overview type (only needed for ninjaRows)
  type?: string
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
  kind: ItemKind
  // where the reward drops, by the community wiki (shown with its credit)
  wiki?: string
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

// a ninjaRows spec as rows: each name once, most valuable first, top N
export function ninjaRowsOf (spec: NinjaRowsSpec, items: readonly PriceLookup[]): ContentRow[] {
  const types = Array.isArray(spec.type) ? spec.type : [spec.type]
  const best = new Map<string, PriceLookup>()
  for (const it of items) {
    if (!it.type || !types.includes(it.type)) continue
    if (spec.prefix && !it.name.startsWith(spec.prefix)) continue
    const prev = best.get(it.name)
    if (!prev || it.chaos < prev.chaos) best.set(it.name, it)
  }
  return [...best.values()]
    .sort((a, b) => b.chaos - a.chaos)
    .slice(0, spec.top)
    .map(it => ({ id: `${it.type!}:${it.name}`, label: it.name, tier: spec.tier, reward: [{ name: it.name, qty: 1 }], cost: [], howTo: spec.howTo }))
}

export function valueRows (def: ContentDef, items: readonly PriceLookup[], wiki: WikiSources | null = null): ValuedRow[] {
  const named = def.rowsFor ? def.rowsFor(items, wiki) : def.rows
  // a whole-list row for an item the table already names is left out (Expedition, 3 Dec 2026)
  const have = new Set(named.map(r => r.reward[0]?.name))
  const rows = [...named, ...(def.ninjaRows ?? []).flatMap(spec => ninjaRowsOf(spec, items)).filter(r => !have.has(r.reward[0]?.name))]
  return rows.map(row => {
    const missing: string[] = []
    const rewardValue = row.reward.length ? sum(row.reward, items, missing) : null
    const costValue = row.cost.length ? sum(row.cost, items, missing) : 0
    const profit = rewardValue == null || costValue == null ? null : rewardValue - costValue
    const first = row.reward[0] ? priceOf(row.reward[0].name, items) : null
    const wikiText = row.reward.length === 1 ? wikiSourceOf(wiki, row.reward[0].name) : null
    return { ...row, rewardValue, costValue, profit, missing, url: first?.url, kind: row.kind ?? (first ? itemKindOf(first) : row.reward[0] ? itemKindByName(row.reward[0].name) : 'other'), ...(wikiText && !row.howTo.includes(wikiText) ? { wiki: wikiText } : {}) }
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

export function filterContentRows (rows: ValuedRow[], query: string, kind?: ItemKind | null): ValuedRow[] {
  if (kind) rows = rows.filter(r => r.kind === kind)
  const q = query.trim().toLowerCase()
  if (!q) return rows
  return rows.filter(r => [r.label, r.tier ?? '', r.howTo, ITEM_KINDS[r.kind].label, ...r.reward.map(i => i.name), ...r.cost.map(i => i.name)]
    .some(s => s.toLowerCase().includes(q)))
}

// Deathloom fork (3 Dec 2026, look pass): a one-word verdict per row so the list reads
// at a glance without opening rows. Thresholds in divines (1 div = great, 0.2 = good);
// with no divine rate yet, 150 chaos stands in for one.
export type Verdict = 'great' | 'good' | 'small' | 'skip' | 'unknown'
export function verdictOf (r: Pick<ValuedRow, 'profit'>, divine?: number | null): Verdict {
  if (r.profit == null) return 'unknown'
  if (r.profit <= 0) return 'skip'
  const div = divine && divine > 0 ? divine : 150
  if (r.profit >= div) return 'great'
  if (r.profit >= div * 0.2) return 'good'
  return 'small'
}
