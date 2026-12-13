// Deathloom fork (review item 9): one download of poe.ninja's PoE2 lists per window.
//
// Two stores use the same ~22 PoE2 lists: the PoE2 price check
// (poe2/web/background/Prices.ts, prices in exalted or chaos) and the Market tools
// (web/background/Prices.ts, one flat list in exalted). Each used to download and
// parse every list on its own 4 minute tick and keep its own copy. Now both ask
// `Poe2ListsShare` (one per window, see poe2-ninja-share.ts): it downloads and parses
// the lists once, keeps the result for a while and hands the same copy to both;
// a store asking while a download runs joins it.
// Pure logic (the download itself is passed in), tested in tests/poe2-prices.test.mjs.

import { NINJA_CATEGORIES, ninjaListPath, toDbEntry, coreRate, type NinjaCategory, type PriceDbEntry } from './ninja-poe2'

export interface Poe2ListsSnapshot {
  league: string
  // every category that answered, in NINJA_CATEGORIES order (entry null: empty list)
  lists: Array<{ category: NinjaCategory, entry: PriceDbEntry | null }>
  // per divine, from the lists' `core` block
  rates: { exalted?: number, chaos?: number }
  // download time of the oldest old copy main handed out (poe.ninja down), null = fresh
  staleAt: number | null
  // when this snapshot was made
  at: number
}

// one list: its JSON and, if it is an old copy, when that was downloaded
export type FetchPoe2List = (path: string, category: NinjaCategory, signal: AbortSignal) => Promise<{ json: unknown, staleAt: number | null }>

// about 22 small lists, one at a time (main shares each one between windows too).
// Without the currency list there is no exchange rate, so that one failing fails all.
export async function collectPoe2Lists (
  league: string,
  fetchList: FetchPoe2List,
  signal: AbortSignal,
  now: () => number = Date.now,
  warn: (...args: unknown[]) => void = console.warn
): Promise<Poe2ListsSnapshot> {
  const lists: Poe2ListsSnapshot['lists'] = []
  const rates: Poe2ListsSnapshot['rates'] = {}
  let staleAt: number | null = null
  for (const category of NINJA_CATEGORIES) {
    let json: unknown
    try {
      const got = await fetchList(ninjaListPath(category, league), category, signal)
      json = got.json
      if (got.staleAt != null) staleAt = staleAt == null ? got.staleAt : Math.min(staleAt, got.staleAt)
    } catch (e) {
      if ((e as Error)?.name === 'AbortError' || category.type === 'Currency') throw e
      warn('[poe2 prices]', e)
      continue
    }
    rates.exalted ??= coreRate(json, 'exalted')
    rates.chaos ??= coreRate(json, 'chaos')
    lists.push({ category, entry: toDbEntry(category, json) })
  }
  if (!rates.exalted && !rates.chaos) throw new Error('poe.ninja: no PoE2 exchange rate')
  return { league, lists, rates, staleAt, at: now() }
}

// a fresh snapshot is used for this long, an old copy (poe.ninja down) only briefly
// so it is replaced soon (the stores' own clocks: 31 min update, 4 min retry)
export const POE2_LISTS_FRESH_MS = 30 * 60 * 1000
export const POE2_LISTS_STALE_FRESH_MS = 3 * 60 * 1000
// a download running longer than this is given up (frees the slot for a new one)
export const POE2_LISTS_TIMEOUT_MS = 120 * 1000
// leagues kept (a league switch keeps the previous one for a quick switch back)
const MAX_LEAGUES = 2

function abortError (): Error {
  const err = new Error('The operation was aborted.')
  err.name = 'AbortError'
  return err
}

export class Poe2ListsShare {
  private kept = new Map<string, Poe2ListsSnapshot>()
  private inflight = new Map<string, Promise<Poe2ListsSnapshot>>()

  constructor (
    private fetchList: FetchPoe2List,
    private now: () => number = Date.now,
    private timeoutMs = POE2_LISTS_TIMEOUT_MS,
    private warn: (...args: unknown[]) => void = console.warn
  ) {}

  // the kept snapshot for a league, if still fresh
  peek (league: string): Poe2ListsSnapshot | undefined {
    const s = this.kept.get(league)
    if (!s) return undefined
    const age = this.now() - s.at
    const maxAge = s.staleAt == null ? POE2_LISTS_FRESH_MS : POE2_LISTS_STALE_FRESH_MS
    return age >= 0 && age < maxAge ? s : undefined
  }

  // fresh kept copy, or the running download, or a new one. `signal` only stops
  // this caller waiting: the download goes on for the other store.
  get (league: string, signal?: AbortSignal): Promise<Poe2ListsSnapshot> {
    if (signal?.aborted) return Promise.reject(abortError())
    const hit = this.peek(league)
    if (hit) return Promise.resolve(hit)
    let p = this.inflight.get(league)
    if (!p) {
      p = this.start(league)
      this.inflight.set(league, p)
    }
    return signal ? untilAborted(p, signal) : p
  }

  private start (league: string): Promise<Poe2ListsSnapshot> {
    const controller = new AbortController()
    const timer = setTimeout(() => { controller.abort() }, this.timeoutMs)
    return collectPoe2Lists(league, this.fetchList, controller.signal, this.now, this.warn)
      .then((s) => {
        this.kept.delete(league)
        this.kept.set(league, s)
        while (this.kept.size > MAX_LEAGUES) this.kept.delete(this.kept.keys().next().value as string)
        return s
      })
      .finally(() => {
        clearTimeout(timer)
        this.inflight.delete(league)
      })
  }
}

function untilAborted<T> (p: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(abortError())
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => { reject(abortError()) }
    signal.addEventListener('abort', onAbort, { once: true })
    p.then(
      (v) => { signal.removeEventListener('abort', onAbort); resolve(v) },
      (e) => { signal.removeEventListener('abort', onAbort); reject(e) }
    )
  })
}
