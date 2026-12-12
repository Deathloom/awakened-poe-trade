// Deathloom fork (backlog #30, 12 Dec 2026): Value bag. Each item the player adds
// (Open as… → Add to value bag, or its optional Direct shortcut) goes on a running
// list with a total. Kept in memory only: no stash reading, nothing saved or sent.
// Pure logic only so tests/run.mjs can check it.
import { round, totalText, unitAbbr, type SmallUnit } from '../instant-card/instant-card'

export interface BagEntry {
  // same key = same item: its count goes up instead of a second row
  key: string
  name: string
  icon: string | null
  // items in the copied stack (1 for gear)
  count: number
  // poe.ninja price of one in small units, null = no quick price (rares, unknown)
  each: number | null
  unit: SmallUnit
}

export type BagRow = BagEntry

export const BAG_MAX_ROWS = 200

export function addToBag (rows: readonly BagRow[], entry: BagEntry): BagRow[] {
  const count = Math.max(1, Math.round(entry.count) || 1)
  const i = rows.findIndex(r => r.key === entry.key)
  if (i >= 0) {
    const old = rows[i]
    const row: BagRow = { ...old, count: old.count + count, each: entry.each ?? old.each, icon: entry.icon ?? old.icon }
    return [row, ...rows.slice(0, i), ...rows.slice(i + 1)]
  }
  return [{ ...entry, count }, ...rows].slice(0, BAG_MAX_ROWS)
}

export function removeFromBag (rows: readonly BagRow[], key: string): BagRow[] {
  return rows.filter(r => r.key !== key)
}

// the player types a price for a row poe.ninja has none for (or a better one)
export function setBagPrice (rows: readonly BagRow[], key: string, each: number | null): BagRow[] {
  const v = each != null && Number.isFinite(each) && each > 0 ? each : null
  return rows.map(r => r.key === key ? { ...r, each: v } : r)
}

export function setBagCount (rows: readonly BagRow[], key: string, count: number): BagRow[] {
  const n = Math.round(count)
  if (!Number.isFinite(n)) return [...rows]
  if (n <= 0) return removeFromBag(rows, key)
  return rows.map(r => r.key === key ? { ...r, count: n } : r)
}

export interface BagTotal {
  // in small units of `unit`
  small: number
  unit: SmallUnit
  items: number
  // rows with no price, left out of the total
  unpriced: number
}

// One total per unit (a PoE2 bag in exalted, or chaos if the player picked it).
// The unit with most rows comes first.
export function bagTotals (rows: readonly BagRow[]): BagTotal[] {
  const by = new Map<SmallUnit, BagTotal>()
  for (const r of rows) {
    const t = by.get(r.unit) ?? { small: 0, unit: r.unit, items: 0, unpriced: 0 }
    t.items += r.count
    if (r.each == null) t.unpriced += 1
    else t.small += r.each * r.count
    by.set(r.unit, t)
  }
  return [...by.values()].sort((a, b) => b.items - a.items)
}

// Text to paste (Discord, a note): one line per row, then the total
export function bagText (rows: readonly BagRow[], divRate: number | undefined): string {
  if (!rows.length) return 'Value bag: empty'
  const lines = rows.map(r => {
    const worth = r.each == null ? 'no price' : totalText(r.count, r.each, r.unit, divRate)
    return `${r.count > 1 ? `${r.count}× ` : ''}${r.name}: ${worth}`
  })
  const totals = bagTotals(rows).map(t => {
    const sum = t.small > 0 ? totalText(1, t.small, t.unit, divRate) : `0 ${unitAbbr(t.unit)}`
    return t.unpriced ? `${sum} (${t.unpriced} without a price)` : sum
  })
  return [`Value bag (${rows.reduce((n, r) => n + r.count, 0)} items): ${totals.join(' + ')}`, ...lines].join('\n')
}

// "12" / "0.5" / "1,200" typed into a price box: small units, null = cleared or not a number
export function parsePriceInput (text: string): number | null {
  const t = text.trim().replace(/,/g, '').replace(/\s*(c|ex|chaos|exalted)$/i, '')
  if (!t) return null
  const v = Number(t)
  return Number.isFinite(v) && v > 0 ? v : null
}

export { round }

// short stable id of copied item text, for rows without a poe.ninja id (rares):
// two different rares never merge, the same copied item does
export function textKey (text: string): string {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0
  return h.toString(36)
}
