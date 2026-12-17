// Deathloom fork (idea 42): how long the overlay takes from opening to ready for a
// price check (settings, language and item data loaded). Kept on this PC only, in
// localStorage, last 20 starts. Shown in Settings → Tools → Speed and crashes.

export interface StartupSample {
  // ms from the window opening to ready
  ms: number
  // ms since epoch
  at: number
}

export const STARTUP_KEY = 'orbhoarder.startup-timing'
export const STARTUP_KEEP = 20
// slower than this gets a hint
export const STARTUP_SLOW_MS = 8000

export function addStartup (list: StartupSample[], s: StartupSample, keep = STARTUP_KEEP): StartupSample[] {
  if (!Number.isFinite(s.ms) || s.ms < 0) return list
  return [...list, { ms: Math.round(s.ms), at: s.at }].slice(-keep)
}

export function parseStartups (raw: string | null): StartupSample[] {
  if (!raw) return []
  try {
    const v = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    return v.filter((x) => x && typeof x.ms === 'number' && typeof x.at === 'number')
  } catch {
    return []
  }
}

export interface StartupSummary {
  count: number
  last: number
  median: number
  slowest: number
  slow: boolean
}

export function summariseStartups (list: StartupSample[]): StartupSummary | null {
  if (!list.length) return null
  const ms = list.map((s) => s.ms).sort((a, b) => a - b)
  const mid = Math.floor(ms.length / 2)
  const median = ms.length % 2 ? ms[mid] : Math.round((ms[mid - 1] + ms[mid]) / 2)
  return {
    count: list.length,
    last: list[list.length - 1].ms,
    median,
    slowest: ms[ms.length - 1],
    slow: median > STARTUP_SLOW_MS
  }
}

// browser side: called once when the overlay is ready
export function recordStartup (ms: number, store: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage): void {
  if (!store) return
  try {
    const list = addStartup(parseStartups(store.getItem(STARTUP_KEY)), { ms, at: Date.now() })
    store.setItem(STARTUP_KEY, JSON.stringify(list))
  } catch { /* storage full or blocked: skip */ }
}

export function readStartups (store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): StartupSample[] {
  try { return parseStartups(store?.getItem(STARTUP_KEY) ?? null) } catch { return [] }
}
