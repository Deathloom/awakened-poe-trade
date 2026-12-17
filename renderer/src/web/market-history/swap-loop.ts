// Deathloom fork (idea 22, Currency Exchange swap loop): type three currencies
// and the ratios the in-game Currency Exchange offers between them (A → B → C → A).
// It works out what one A comes back as, and which leg beats poe.ninja's ratio.
// Pure (unit-tested in tests/swap-loop.test.mjs).

// "you give : you get", like 1:180, 3:40 or 180 (= 1:180). Returns how many you
// get for one you give.
export function parseRate (text: string | undefined): number | null {
  const t = (text ?? '').trim().replace(/,/g, '.').replace(/\s+/g, '')
  if (!t) return null
  let m = /^(\d+(?:\.\d+)?)[:/x](\d+(?:\.\d+)?)$/i.exec(t)
  if (m) {
    const give = Number(m[1]); const get = Number(m[2])
    return give > 0 && get > 0 ? get / give : null
  }
  m = /^(\d+(?:\.\d+)?)$/.exec(t)
  if (m) {
    const n = Number(m[1])
    return n > 0 ? n : null
  }
  return null
}

export interface LoopLeg {
  // how many of the next currency one of this one buys on the Exchange
  rate: number | null
  // poe.ninja's ratio for the same swap (price of this / price of the next)
  fair: number | null
}

export interface LoopResult {
  // what one of the first currency comes back as, after all three swaps
  back: number | null
  pct: number | null
  legs: Array<{ pct: number | null }>
}

export function loopResult (legs: LoopLeg[]): LoopResult {
  const rates = legs.map(l => l.rate)
  const back = rates.length && rates.every((r): r is number => r != null && r > 0)
    ? rates.reduce((a, r) => a * r, 1)
    : null
  return {
    back,
    pct: back != null ? (back - 1) * 100 : null,
    legs: legs.map(l => ({ pct: l.rate != null && l.fair != null && l.fair > 0 ? (l.rate / l.fair - 1) * 100 : null }))
  }
}

export function fairRate (fromPrice: number | null, toPrice: number | null): number | null {
  return fromPrice != null && toPrice != null && fromPrice > 0 && toPrice > 0 ? fromPrice / toPrice : null
}

export function loopLine (r: LoopResult, first: string): string {
  if (r.back == null || r.pct == null) return 'Type all three ratios to see the loop.'
  const back = r.back >= 100 ? Math.round(r.back) : Math.round(r.back * 1000) / 1000
  if (Math.abs(r.pct) < 0.5) return `1 ${first} comes back as ${back}: no gain.`
  return r.pct > 0
    ? `1 ${first} comes back as ${back}: ${round1(r.pct)}% gain per loop.`
    : `1 ${first} comes back as ${back}: ${round1(-r.pct)}% loss per loop.`
}

const round1 = (n: number) => Math.round(n * 10) / 10

// ---- saved between visits (per game) ----

export interface LoopState { names: [string, string, string], rates: [string, string, string] }
export const LOOP_KEY = 'deathloom.swap-loop.v1'

export function parseLoopState (raw: string | null): LoopState {
  const empty: LoopState = { names: ['', '', ''], rates: ['', '', ''] }
  try {
    const v = JSON.parse(raw ?? 'null')
    if (!v || !Array.isArray(v.names) || !Array.isArray(v.rates)) return empty
    const three = (a: unknown[]) => [0, 1, 2].map(i => typeof a[i] === 'string' ? (a[i] as string).slice(0, 60) : '') as [string, string, string]
    return { names: three(v.names), rates: three(v.rates) }
  } catch { return empty }
}
