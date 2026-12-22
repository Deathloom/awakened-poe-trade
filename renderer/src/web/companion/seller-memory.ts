// Deathloom fork (22 Dec ideas, #5): quiet seller memory. When you send a buy whisper
// (Client.txt "@To <char>: Hi, I would like to buy…") and that player never writes back,
// price check dims their listings next time, with when you asked. Any whisper from them
// afterwards counts as an answer and clears it. Per game, this PC only, newest 300
// players; a quiet mark fades after QUIET_KEEP_MS. Pure (tests/seller-memory.test.mjs);
// the log reader in char-level.ts feeds it.
import { gameKey } from '../game-storage'

export const SELLER_KEY = 'deathloom.seller-memory.v1'
export const MAX_SELLERS = 300
// no answer this long after your last ask = quiet
export const QUIET_AFTER_MS = 15 * 60_000
// a quiet mark is dropped after a week (players come back)
export const QUIET_KEEP_MS = 7 * 24 * 3600_000
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype'])

export interface SellerNote { askedAt: number, item: string, answered: boolean }
export type SellerStore = Record<string, SellerNote>
export type WhisperEvent = { kind: 'ask', char: string, item: string, at: number } | { kind: 'reply', char: string, at: number }

export function parseSellers (raw: string | null): SellerStore {
  const out: SellerStore = {}
  try {
    const v = JSON.parse(raw ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out
    for (const [char, n] of Object.entries(v as Record<string, Partial<SellerNote> | null>)) {
      if (!n || UNSAFE.has(char) || char.length > 40) continue
      if (typeof n.askedAt !== 'number' || !Number.isFinite(n.askedAt)) continue
      out[char] = { askedAt: n.askedAt, item: typeof n.item === 'string' ? n.item.slice(0, 80) : '', answered: n.answered === true }
    }
  } catch {}
  return out
}

// Whisper events -> updated store (null: nothing changed).
export function applyWhispers (start: SellerStore, events: WhisperEvent[]): SellerStore | null {
  let s: SellerStore | null = null
  for (const e of events) {
    if (!e.char || UNSAFE.has(e.char) || e.char.length > 40) continue
    if (e.kind === 'ask') {
      s ??= { ...start }
      s[e.char] = { askedAt: e.at, item: e.item.slice(0, 80), answered: false }
    } else {
      const was = (s ?? start)[e.char]
      if (was && !was.answered && e.at >= was.askedAt) {
        s ??= { ...start }
        s[e.char] = { ...was, answered: true }
      }
    }
  }
  if (!s) return null
  const keys = Object.keys(s)
  if (keys.length > MAX_SELLERS) {
    const st = s
    s = Object.fromEntries(keys.sort((a, b) => st[b].askedAt - st[a].askedAt).slice(0, MAX_SELLERS).map(k => [k, st[k]]))
  }
  return s
}

// The quiet note for a listing's character, or null.
export function quietSeller (s: SellerStore, char: string | undefined, now: number): SellerNote | null {
  if (!char) return null
  const n = s[char]
  if (!n || n.answered) return null
  const age = now - n.askedAt
  return age >= QUIET_AFTER_MS && age <= QUIET_KEEP_MS ? n : null
}

export function quietTitle (n: SellerNote): string {
  return `Didn't answer your whisper${n.item ? ` about ${n.item}` : ''} on ${new Date(n.askedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
}

export function loadSellers (): SellerStore {
  try { return parseSellers(localStorage.getItem(gameKey(SELLER_KEY))) } catch { return {} }
}
export function saveSellers (s: SellerStore) {
  try { localStorage.setItem(gameKey(SELLER_KEY), JSON.stringify(s)) } catch {}
}

// 100 ideas #7: a buy whisper with no answer after WAIT_NEXT_MS: say how long, and that
// the next seller may be quicker. An answer from them (any whisper) stops it.
export const WAIT_NEXT_MS = 2 * 60_000
export function waitHint (t: { direction: 'from' | 'to', at: number, char: string, done?: boolean }, now: number, s: SellerStore): string | null {
  if (t.direction !== 'to' || t.done || !(now - t.at >= WAIT_NEXT_MS)) return null
  if (s[t.char]?.answered) return null
  const min = Math.floor((now - t.at) / 60_000)
  return `No answer for ${min} min: try the next seller`
}
