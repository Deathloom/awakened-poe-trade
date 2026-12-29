// Deathloom fork (backlog #44, 29 Dec 2026): price cache warm-up. If you used the price
// check in the last two weeks (this game), the overlay downloads poe.ninja's prices
// right after start, so the first check after a restart doesn't wait for them.
// PoE1 is one download for every category; PoE2 is poe.ninja's ~22 lists, fetched
// together as one copy (see poe2/web/background/ninja-poe2-lists.ts). Nothing new is
// fetched: these are the same downloads the first check would start, just earlier.
// Only a time per game is kept, on this PC (localStorage). Pure parts unit-tested.

export type WarmGame = 'poe1' | 'poe2'
export interface WarmupStore { poe1?: number, poe2?: number }

export const WARMUP_KEY = 'deathloom.price-warmup.v1'
export const WARMUP_SPAN_MS = 14 * 24 * 60 * 60 * 1000
// after the league list has loaded, so the overlay's own start comes first
export const WARMUP_DELAY_MS = 3000

export function parseWarmup (raw: string | null): WarmupStore {
  let v: unknown
  try { v = JSON.parse(raw ?? 'null') } catch { return {} }
  if (!v || typeof v !== 'object') return {}
  const out: WarmupStore = {}
  for (const g of ['poe1', 'poe2'] as const) {
    const t = (v as Record<string, unknown>)[g]
    if (typeof t === 'number' && Number.isFinite(t) && t > 0) out[g] = t
  }
  return out
}

// the price check was used now (stored once a minute at most)
export function noteCheck (store: WarmupStore, game: WarmGame, now: number): WarmupStore | null {
  const last = store[game]
  if (last != null && now - last >= 0 && now - last < 60_000) return null
  return { ...store, [game]: now }
}

// download prices at start? Only if this game's price check was used in the span
// (a clock that went backwards counts as recent)
export function shouldWarm (store: WarmupStore, game: WarmGame, now: number): boolean {
  const last = store[game]
  if (last == null) return false
  return now - last < WARMUP_SPAN_MS
}

function read (): WarmupStore {
  try { return parseWarmup(localStorage.getItem(WARMUP_KEY)) } catch { return {} }
}

export function rememberPriceCheck (game: WarmGame, now: number = Date.now()): void {
  const next = noteCheck(read(), game, now)
  if (!next) return
  try { localStorage.setItem(WARMUP_KEY, JSON.stringify(next)) } catch {}
}

export function wantsWarmup (game: WarmGame, now: number = Date.now()): boolean {
  return shouldWarm(read(), game, now)
}
