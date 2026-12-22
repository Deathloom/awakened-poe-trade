// Deathloom fork (22 Dec ideas, #26): the Currency Exchange ratios you typed in Bulk sell,
// kept per item and per game, so you see your own trend ("12 each two days ago, 10 now")
// next to poe.ninja's. Only what you typed; nothing is read from the game. This PC only,
// newest 10 per item, 100 items. Pure apart from localStorage (tests/exchange-history.test.mjs).
import { gameKey } from '../game-storage'

export const XHIST_KEY = 'deathloom.exchange-history.v1'
export const PER_ITEM = 10
export const MAX_ITEMS = 100
// a new value within this long replaces the last one (typing corrections)
export const SAME_MS = 30 * 60_000
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype'])

export interface XPoint { each: number, at: number }
export type XHistory = Record<string, XPoint[]>

export function parseHistory (raw: string | null): XHistory {
  const out: XHistory = {}
  try {
    const v = JSON.parse(raw ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out
    for (const [k, list] of Object.entries(v as Record<string, unknown>)) {
      if (UNSAFE.has(k) || k.length > 120 || !Array.isArray(list)) continue
      const pts = list.filter((p): p is XPoint => !!p && typeof p.each === 'number' && Number.isFinite(p.each) && p.each > 0 && typeof p.at === 'number' && Number.isFinite(p.at)).slice(-PER_ITEM)
      if (pts.length) out[k] = pts
    }
  } catch {}
  return out
}

export function addPoint (h: XHistory, key: string, each: number, now: number): XHistory {
  if (!key || UNSAFE.has(key) || key.length > 120 || !(each > 0) || !Number.isFinite(each)) return h
  const list = [...(h[key] ?? [])]
  const last = list[list.length - 1]
  if (last && now - last.at < SAME_MS) list.pop()
  list.push({ each, at: now })
  const next: XHistory = { ...h, [key]: list.slice(-PER_ITEM) }
  const keys = Object.keys(next)
  if (keys.length <= MAX_ITEMS) return next
  const newest = (k: string) => next[k][next[k].length - 1].at
  return Object.fromEntries(keys.sort((a, b) => newest(b) - newest(a)).slice(0, MAX_ITEMS).map(k => [k, next[k]]))
}

// Earlier points (not the newest), newest first, and the change from the oldest kept to now.
export function historyLine (pts: XPoint[] | undefined): { earlier: XPoint[], changePct: number | null } | null {
  if (!pts || pts.length < 2) return null
  const now = pts[pts.length - 1]
  const first = pts[0]
  return { earlier: pts.slice(0, -1).reverse().slice(0, 3), changePct: Math.round(((now.each - first.each) / first.each) * 100) }
}

export function loadHistory (): XHistory {
  try { return parseHistory(localStorage.getItem(gameKey(XHIST_KEY))) } catch { return {} }
}
export function saveHistory (h: XHistory) {
  try { localStorage.setItem(gameKey(XHIST_KEY), JSON.stringify(h)) } catch {}
}
