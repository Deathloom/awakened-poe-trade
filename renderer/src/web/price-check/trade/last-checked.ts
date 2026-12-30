// Deathloom fork (22 Dec ideas, #3): "Last time you checked". The price line remembers
// what it said for an item, per game, and shows it the next time you check the same
// item, with how long ago. Rares and magic items are matched by their full item text
// (the same item, not just the same base); everything else by its name. This PC only,
// newest 300 items. Pure apart from localStorage (tested in tests/last-checked.test.mjs).
import { gameKey } from '../../game-storage'

export const LAST_CHECKED_KEY = 'deathloom.last-checked.v1'
const MAX = 300
// a second look within this time is the same check, not "last time"
export const SAME_CHECK_MS = 10 * 60_000

export interface Memo { text: string, at: number }
type Store = Record<string, Memo>

function hash (s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

export function itemMemoKey (item: { rarity?: string, rawText?: string, info?: { refName?: string } }): string | null {
  const name = item.info?.refName
  if (!name || item.rawText === 'VIRTUAL_ITEM') return null
  if (item.rarity === 'Rare' || item.rarity === 'Magic') {
    // the note line ("~price 5 chaos"), separators and blank lines don't make it another item
    const text = (item.rawText ?? '').split(/\r?\n/).filter(l => l.trim() && !/^Note:/.test(l) && !/^-+$/.test(l.trim())).join('\n')
    return text ? `${name}#${hash(text)}` : null
  }
  return `${name}|${item.rarity ?? ''}`
}

export function readStore (raw: string | null): Store {
  try {
    const v = JSON.parse(raw ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    const out: Store = {}
    for (const [k, m] of Object.entries(v as Record<string, unknown>)) {
      const o = m as Partial<Memo> | null
      if (o && typeof o.text === 'string' && typeof o.at === 'number' && Number.isFinite(o.at)) out[k.slice(0, 200)] = { text: o.text.slice(0, 120), at: o.at }
    }
    return out
  } catch { return {} }
}

// The newest MAX entries, this one added or replaced.
export function remember (store: Store, key: string, text: string, now: number): Store {
  const next: Store = { ...store, [key]: { text: text.slice(0, 120), at: now } }
  const keys = Object.keys(next)
  if (keys.length <= MAX) return next
  keys.sort((a, b) => next[b].at - next[a].at)
  const kept: Store = {}
  for (const k of keys.slice(0, MAX)) kept[k] = next[k]
  return kept
}

// 100 ideas L1 (30 Dec 2026): remember a price line once per item, and only once the search
// has finished: a line shown while listings still arrive is a partial price.
export function shouldRemember (key: string | null | undefined, text: string | undefined, waiting: boolean | undefined, savedKey: string): boolean {
  return !!key && !!text && !waiting && savedKey !== key
}

// What to show from an earlier check, or null for none (or one just now).
export function earlier (store: Store, key: string, now: number): Memo | null {
  const m = store[key]
  return m && now - m.at >= SAME_CHECK_MS ? m : null
}

export function ago (at: number, now: number): string {
  const min = Math.max(0, Math.round((now - at) / 60_000))
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 36) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

export function loadMemos (): Store {
  try { return readStore(localStorage.getItem(gameKey(LAST_CHECKED_KEY))) } catch { return {} }
}
export function saveMemo (key: string, text: string, now = Date.now()) {
  try { localStorage.setItem(gameKey(LAST_CHECKED_KEY), JSON.stringify(remember(loadMemos(), key, text, now))) } catch {}
}
