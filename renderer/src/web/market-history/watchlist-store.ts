// Deathloom fork (S3): pure parts of the market history watchlist (no Vue, no
// localStorage) so they're unit tested. Keeps the stored list well under the
// browser's ~5 MB localStorage limit: 50 items at full hourly history was ~6.5 MB
// and a failed save lost the history silently.

import { isDuplicateAlert, MAX_PRICE_ALERTS, type PriceAlertDir, type PriceAlertInput } from '@ipc/price-alerts'
import type { Game } from '@ipc/game'

export interface WatchedItem {
  key: string
  ns: string
  name: string
  variant?: string
  label: string
  icon?: string
  league: string
  addedAt: number
  // [time ms, chaos]
  points: Array<[number, number]>
  // Old % move alert (before there was one alert type). Only read once, to turn it
  // into price alerts (oldAlertMove), then dropped from the list.
  alert?: { pct: number, base: number }
  // 100 ideas #6: which group it's in (none = Other)
  group?: string
}

// 100 ideas #6: watched groups. Three ready names; the order on the page is theirs,
// then any other name A to Z, then the items in no group ("Other").
export const WATCH_GROUPS = ['League start', 'Crafting', 'To sell'] as const
export const WATCH_FOLDED_KEY = 'orbhoarder-local.watch-folded.v1'
export interface WatchGroup<T> { name: string, label: string, items: T[], folded: boolean }
export function groupWatched<T extends { group?: string }> (items: readonly T[], folded: readonly string[]): Array<WatchGroup<T>> {
  const by = new Map<string, T[]>()
  for (const it of items) {
    const g = typeof it.group === 'string' ? it.group.trim().slice(0, 40) : ''
    const list = by.get(g) ?? []
    list.push(it)
    by.set(g, list)
  }
  const rank = (n: string) => n === '' ? 99 : (WATCH_GROUPS as readonly string[]).includes(n) ? (WATCH_GROUPS as readonly string[]).indexOf(n) : 50
  return [...by.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([name, list]) => ({ name, label: name || 'Other', items: list, folded: folded.includes(name) }))
}

export const MAX_ITEMS = 50
export const MAX_POINTS = 24 * 120 // ~4 months hourly (a ceiling; thinning keeps it far lower)
export const HOURLY_DAYS = 14
const DAY = 24 * 60 * 60_000

// Points older than HOURLY_DAYS keep one per day (the last of that day);
// newer ones stay hourly. Returns the same array when nothing changed.
export function thinPoints (points: Array<[number, number]>, now: number): Array<[number, number]> {
  const cutoff = now - HOURLY_DAYS * DAY
  if (!points.length || points[0][0] >= cutoff) return points
  const out: Array<[number, number]> = []
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    if (p[0] >= cutoff) { out.push(p); continue }
    const next = points[i + 1]
    // last old point of its UTC day
    if (!next || next[0] >= cutoff || Math.floor(next[0] / DAY) !== Math.floor(p[0] / DAY)) out.push(p)
  }
  if (out.length > MAX_POINTS) out.splice(0, out.length - MAX_POINTS)
  return out.length === points.length ? points : out
}

export function canAdd (list: WatchedItem[]): boolean {
  return list.length < MAX_ITEMS
}

export interface PriceNow { key: string, chaos: number }

// One pass for every watched item with a price (was one load + save per item):
// adds a point when the last is older than minGap and thins old points.
// Mutates `list`; `changed` says whether to save.
export function applyPrices (list: WatchedItem[], prices: PriceNow[], now: number, minGap = 55 * 60_000): { changed: boolean } {
  let changed = false
  for (const { key, chaos } of prices) {
    const w = list.find(x => x.key === key)
    if (!w) continue
    const last = w.points[w.points.length - 1]
    if (!last || now - last[0] >= minGap) {
      w.points.push([now, chaos])
      changed = true
    }
    const thinned = thinPoints(w.points, now)
    if (thinned !== w.points) { w.points = thinned; changed = true }
  }
  return { changed }
}

// ---- one price alert type (review item 10) ------------------------------------
// Watched rows used to have two bells: a % move alert kept here (only checked
// while the Market panel was open) and price lines kept in main (checked even with
// every window closed). Now there are only price lines; "% move" is a shortcut
// that adds two of them, one above and one below today's price.

export const MOVE_STEPS = [10, 20, 50]

// 3 significant digits, so a 0.05 c item doesn't round to 0
function round3 (n: number): number {
  return Number(n.toPrecision(3))
}

// the two price lines for "tell me when it moves pct % from base"
export function moveLines (base: number, pct: number): Array<{ dir: PriceAlertDir, value: number }> {
  if (!(Number.isFinite(base) && base > 0 && Number.isFinite(pct) && pct > 0 && pct < 100)) return []
  return [
    { dir: 'above', value: round3(base * (1 + pct / 100)) },
    { dir: 'below', value: round3(base * (1 - pct / 100)) }
  ]
}

// The price alerts for one item moving pct % from base, in the game's core unit
// (PoE1 chaos, PoE2 exalted, same as the watched prices).
export function moveAlertInputs (
  item: { league: string, type: string, name: string, variant?: string, label: string },
  base: number, pct: number, game: Game
): PriceAlertInput[] {
  return moveLines(base, pct).map(l => ({
    league: item.league,
    type: item.type,
    name: item.name,
    variant: item.variant,
    label: item.label,
    dir: l.dir,
    value: l.value,
    unit: game === 'poe2' ? 'exalted' : 'chaos',
    ...(game === 'poe2' ? { game: 'poe2' as const } : {})
  }))
}

// Old % alerts of watched items -> price alerts, once. `typeOf` gives an item's
// poe.ninja list type (only known once its price is loaded; items without one wait
// for a later try). Lines main already has are skipped. When they don't all fit
// under main's limit nothing moves (the old alerts stay, so none is lost) and
// `full` says why.
export function oldAlertMove (
  list: WatchedItem[],
  typeOf: (w: WatchedItem) => string | undefined,
  rules: PriceAlertInput[],
  game: Game,
  max = MAX_PRICE_ALERTS
): { moves: Array<{ key: string, inputs: PriceAlertInput[] }>, full: boolean } {
  const moves: Array<{ key: string, inputs: PriceAlertInput[] }> = []
  const all: PriceAlertInput[] = []
  for (const w of list) {
    if (!w.alert) continue
    const type = typeOf(w)
    if (!type) continue
    const inputs = moveAlertInputs({ ...w, type }, w.alert.base, w.alert.pct, game)
      .filter(input => !isDuplicateAlert(rules, input) && !isDuplicateAlert(all, input))
    all.push(...inputs)
    moves.push({ key: w.key, inputs })
  }
  if (rules.length + all.length > max) return { moves: [], full: true }
  return { moves, full: false }
}
