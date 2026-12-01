// Deathloom fork (N17): poe.ninja could not be reached, so the app's main process
// handed out the last good price list it had (marked with this header). Shared by
// every price store in the window (PoE1, PoE2 price check, Market tools).
import { shallowRef } from 'vue'

export const STALE_HEADER = 'x-orbhoarder-stale-at'
// when the prices in use were downloaded, if they are an old copy (null = fresh)
export const pricesStaleAt = shallowRef<number | null>(null)

type HasHeaders = { headers: { get (name: string): string | null } }

// download time of an old copy, null for fresh prices
export function staleAtOf (response: HasHeaders): number | null {
  const at = Number(response.headers.get(STALE_HEADER))
  return Number.isFinite(at) && at > 0 ? at : null
}

// several lists (PoE2): the oldest one counts
export function oldest (a: number | null, b: number | null): number | null {
  return a == null ? b : b == null ? a : Math.min(a, b)
}

// once all lists of a download are in
export function setStaleAt (at: number | null) {
  pricesStaleAt.value = at
}

// when to try poe.ninja again: an old copy is retried after `retryMs` instead of the
// usual `updateMs` (returns the "last update" time to keep)
export function nextUpdateBase (now: number, staleAt: number | null, updateMs: number, retryMs: number): number {
  return staleAt == null ? now : now - updateMs + retryMs
}
