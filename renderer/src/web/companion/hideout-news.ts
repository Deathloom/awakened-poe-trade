// Deathloom fork (idea 14, hideout card): when you enter your hideout, one small
// card says what moved since you last looked: items on your Sell list whose
// poe.ninja price dropped, and items on your Shopping list that got cheaper.
// Off by default (Settings → Panels → cards); shows at most once every 30 minutes
// and only when something moved. Friends' build updates are not part of it.
// Pure (tests/hideout-news.test.mjs).

import { gameKey } from '../game-storage'

export interface PricedEntry { key: string, label: string, price: number | null }
export interface PriceMove { key: string, label: string, from: number, to: number, pct: number }
export interface HideoutNews { drops: PriceMove[], cheaper: PriceMove[], intro?: { watched: number } }
export interface PriceSnap { at: number, prices: Record<string, number> }

// a move worth a card
export const MOVE_PCT = 15
export const GAP_MS = 30 * 60 * 1000
// a baseline older than this is replaced, so a card compares with the last week at most
export const BASELINE_MS = 7 * 24 * 60 * 60 * 1000
const MAX_ROWS = 4

export function isHideoutArea (code: string): boolean {
  return /hideout/i.test(code)
}

function moves (list: PricedEntry[], snap: PriceSnap): PriceMove[] {
  const out: PriceMove[] = []
  for (const e of list) {
    const from = snap.prices[e.key]
    if (e.price == null || !(from > 0)) continue
    const pct = (e.price - from) / from * 100
    if (pct <= -MOVE_PCT) out.push({ key: e.key, label: e.label, from, to: e.price, pct })
  }
  return out.sort((a, b) => a.pct - b.pct).slice(0, MAX_ROWS)
}

export function hideoutNews (sell: PricedEntry[], buy: PricedEntry[], snap: PriceSnap | null): HideoutNews {
  if (!snap) return { drops: [], cheaper: [] }
  return { drops: moves(sell, snap), cheaper: moves(buy, snap) }
}

export function hasNews (n: HideoutNews): boolean {
  return n.drops.length > 0 || n.cheaper.length > 0
}

// the prices to compare with next time. With reset false (no card was shown) the old
// baseline is kept, so a slow slide over several hideout visits still adds up to a
// card; new list items join at today's price. With reset true (a card was shown, or
// the baseline is over a week old) everything starts again from today's prices. An
// entry without a price keeps its old one either way.
export function nextSnap (lists: PricedEntry[][], old: PriceSnap | null, now = Date.now(), reset = true): PriceSnap {
  const keep = !reset && old != null && now - old.at < BASELINE_MS
  const prices: Record<string, number> = {}
  for (const list of lists) {
    for (const e of list) {
      const was = old?.prices[e.key]
      if (keep && was != null && was > 0) prices[e.key] = was
      else if (e.price != null && e.price > 0) prices[e.key] = e.price
      else if (was != null && was > 0) prices[e.key] = was
    }
  }
  return { at: keep ? old.at : now, prices }
}

// the one-off card on the first hideout visit after turning it on, so you can see it works
export function introNews (watched: number): HideoutNews {
  return { drops: [], cheaper: [], intro: { watched } }
}

export function dueToShow (lastShown: number, now = Date.now()): boolean {
  return now - lastShown >= GAP_MS
}

// ---- this PC's storage ----

const ON_KEY = 'deathloom.hideout-card.on.v1'
const SNAP_KEY = 'deathloom.hideout-card.snap.v1'
const SHOWN_KEY = 'deathloom.hideout-card.shown.v1'
const INTRO_KEY = 'deathloom.hideout-card.intro.v1'
export const HIDEOUT_CARD_ON_KEY = ON_KEY

export function hideoutCardOn (): boolean {
  try { return localStorage.getItem(ON_KEY) === '1' } catch { return false }
}
export function setHideoutCardOn (on: boolean) {
  try {
    localStorage.setItem(ON_KEY, on ? '1' : '0')
    // turning it on again shows the first-visit card again
    if (on) localStorage.removeItem(INTRO_KEY)
  } catch {}
}
export function introSeen (): boolean {
  try { return localStorage.getItem(INTRO_KEY) === '1' } catch { return true }
}
export function markIntroSeen () {
  try { localStorage.setItem(INTRO_KEY, '1') } catch {}
}
export function parseSnap (raw: string | null): PriceSnap | null {
  try {
    const v = JSON.parse(raw ?? 'null')
    if (!v || typeof v.at !== 'number' || !v.prices || typeof v.prices !== 'object') return null
    const prices: Record<string, number> = {}
    for (const [k, p] of Object.entries(v.prices as Record<string, unknown>)) if (typeof p === 'number' && p > 0) prices[k] = p
    return { at: v.at, prices }
  } catch { return null }
}
export function loadSnap (): PriceSnap | null {
  try { return parseSnap(localStorage.getItem(gameKey(SNAP_KEY))) } catch { return null }
}
export function saveSnap (s: PriceSnap) {
  try { localStorage.setItem(gameKey(SNAP_KEY), JSON.stringify(s)) } catch {}
}
export function lastShown (): number {
  try { return Number(localStorage.getItem(gameKey(SHOWN_KEY))) || 0 } catch { return 0 }
}
export function markShown (now = Date.now()) {
  try { localStorage.setItem(gameKey(SHOWN_KEY), String(now)) } catch {}
}
