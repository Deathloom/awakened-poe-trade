// Deathloom fork (F4a, performance review): every window (overlay, Money tools,
// Market overview, Market history) downloads poe.ninja's full price list (several MB)
// on its own. Main keeps a successful download for a few minutes so the other
// windows get the same prices without downloading them again.
// Pure logic only (no Electron), tested in tests/logic.test.mjs.

export const NINJA_CACHE_TTL_MS = 10 * 60 * 1000
// PoE2 prices come as ~25 small lists per league (one per poe.ninja category)
export const NINJA_CACHE_MAX_ENTRIES = 40
export const NINJA_CACHE_MAX_BODY_BYTES = 50 * 1024 * 1024

export interface CachedResponse {
  statusCode: number
  statusMessage: string
  headers: Record<string, string | string[]>
  body: Uint8Array
}

// `path` is the part after `/proxy/`, e.g.
// `poe.ninja/poe1/api/economy/current/dense/overviews?league=Keepers&language=en`
export function isCacheableProxyRequest (method: string | undefined, path: string): boolean {
  if (method !== 'GET') return false
  let url: URL
  try {
    url = new URL('https://' + path)
  } catch {
    return false
  }
  if (url.hostname !== 'poe.ninja' || url.port !== '' || url.username || url.password) return false
  return /^\/(poe1\/|poe2\/)?api\/economy\/current\/dense\/overviews$/.test(url.pathname) ||
    // Deathloom fork (B2): PoE2 price lists, one per category
    /^\/poe2\/api\/economy\/(exchange\/current\/overview|stash\/current\/item\/overview)$/.test(url.pathname)
}

// ---- Deathloom fork (review item 9): PoE2 trade data shared by all windows -------
// Every window in PoE2 mode downloads GGG's PoE2 trade item and stat lists (1-3 MB
// each, from a rate-limited API). Main keeps one good copy of each for 2 hours and
// hands it to every window. Only these two exact public GETs: no query, no other
// path, no other host. They are the same for every player (no account data), and
// the kept copy never carries Set-Cookie (see downloadToMemory in proxy.ts).
// None of the poe.ninja extras (price alerts, poe.ninja status, last good prices).

export const GAME_DATA_CACHE_TTL_MS = 2 * 60 * 60 * 1000
export const GAME_DATA_CACHE_MAX_ENTRIES = 2
const GAME_DATA_PATHS = new Set([
  'www.pathofexile.com/api/trade2/data/items',
  'www.pathofexile.com/api/trade2/data/stats'
])

// `path` is the part after `/proxy/`; compared as a whole string, so no query,
// fragment, port, user name, `..` or encoded variant can match
export function isSharedGameDataRequest (method: string | undefined, path: string): boolean {
  return method === 'GET' && GAME_DATA_PATHS.has(path)
}

export class ResponseCache {
  private entries = new Map<string, { at: number, value: CachedResponse }>()
  private inflight = new Map<string, Promise<CachedResponse>>()

  constructor (
    private ttlMs = NINJA_CACHE_TTL_MS,
    private maxEntries = NINJA_CACHE_MAX_ENTRIES,
    private now: () => number = Date.now
  ) {}

  get size () { return this.entries.size }

  get (key: string): CachedResponse | undefined {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    if (this.now() - entry.at >= this.ttlMs) {
      this.entries.delete(key)
      return undefined
    }
    return entry.value
  }

  set (key: string, value: CachedResponse) {
    // only successful responses are kept (errors and rate limits are retried)
    if (value.statusCode !== 200) return
    // something this big isn't the price list: pass it on, don't keep it
    if (value.body.byteLength > NINJA_CACHE_MAX_BODY_BYTES) return
    const now = this.now()
    for (const [k, entry] of this.entries) {
      if (now - entry.at >= this.ttlMs) this.entries.delete(k)
    }
    this.entries.delete(key)
    this.entries.set(key, { at: now, value })
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value as string
      this.entries.delete(oldest)
    }
  }

  // fresh copy, or one download shared by everyone asking for the same key meanwhile
  fetch (key: string, load: () => Promise<CachedResponse>): Promise<CachedResponse> {
    const hit = this.get(key)
    if (hit) return Promise.resolve(hit)
    const pending = this.inflight.get(key)
    if (pending) return pending
    const p = load().then(
      (res) => { this.set(key, res); return res },
    ).finally(() => { this.inflight.delete(key) })
    this.inflight.set(key, p)
    return p
  }
}

// ---- Deathloom fork (N17): last good prices when poe.ninja is down ---------------
// Every fresh price list is remembered (in memory, and on disk at most every 30
// minutes so it survives a restart). When poe.ninja can't be reached or answers
// with an error, the last good copy (at most 3 days old) is handed out instead,
// marked with STALE_HEADER so the windows can say "prices as of …".

export const STALE_HEADER = 'x-orbhoarder-stale-at'
export const NINJA_STALE_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000
export const NINJA_STALE_SAVE_EVERY_MS = 30 * 60 * 1000

export interface LastGood { at: number, value: CachedResponse }
export interface LastGoodBackend {
  read (name: string): LastGood | undefined
  write (name: string, entry: LastGood): void
}

// a file name for a request path (letters, digits and _ only)
export function lastGoodName (key: string): string {
  return key.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 180)
}

export class LastGoodStore {
  private mem = new Map<string, LastGood>()
  private savedAt = new Map<string, number>()

  constructor (
    private backend?: LastGoodBackend,
    private now: () => number = Date.now,
    private maxEntries = NINJA_CACHE_MAX_ENTRIES
  ) {}

  remember (key: string, value: CachedResponse) {
    if (value.statusCode !== 200 || value.body.byteLength > NINJA_CACHE_MAX_BODY_BYTES) return
    const at = this.now()
    this.mem.delete(key)
    this.mem.set(key, { at, value })
    while (this.mem.size > this.maxEntries) this.mem.delete(this.mem.keys().next().value as string)
    const saved = this.savedAt.get(key)
    if (this.backend && (saved == null || at - saved >= NINJA_STALE_SAVE_EVERY_MS)) {
      this.savedAt.set(key, at)
      try { this.backend.write(lastGoodName(key), { at, value }) } catch {}
    }
  }

  // the last good copy, if there is one young enough
  stale (key: string): LastGood | undefined {
    let entry = this.mem.get(key)
    if (!entry && this.backend) {
      try { entry = this.backend.read(lastGoodName(key)) } catch { entry = undefined }
      if (entry) this.mem.set(key, entry)
    }
    if (!entry || entry.value.statusCode !== 200) return undefined
    const age = this.now() - entry.at
    return age >= 0 && age <= NINJA_STALE_MAX_AGE_MS ? entry : undefined
  }
}

// the response handed out in place of a failed download
export function staleResponse (entry: LastGood): CachedResponse {
  return {
    ...entry.value,
    headers: { ...entry.value.headers, [STALE_HEADER]: String(entry.at), 'access-control-expose-headers': STALE_HEADER }
  }
}
