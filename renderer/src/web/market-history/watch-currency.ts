// Deathloom fork (1 Jan 2027, Gerhard's ask): the watch list shows big prices in divines
// (a tester saw Omen of Light as 8,000+ exalted). Automatic: divines from 1 divine up, else
// exalted (PoE2) or chaos (PoE1); or always divines, always the small unit, or both.
// The other unit is always in the hover text. Pure; tested in tests/watch-currency.test.mjs.

export type WatchCurrency = 'auto' | 'div' | 'core' | 'both'
export const WATCH_CURRENCY_KEY = 'apt.watch-currency'
export const WATCH_CURRENCIES: WatchCurrency[] = ['auto', 'div', 'core', 'both']

export function parseWatchCurrency (v: unknown): WatchCurrency {
  return WATCH_CURRENCIES.includes(v as WatchCurrency) ? v as WatchCurrency : 'auto'
}

export function nextWatchCurrency (v: WatchCurrency): WatchCurrency {
  return WATCH_CURRENCIES[(WATCH_CURRENCIES.indexOf(v) + 1) % WATCH_CURRENCIES.length]
}

export function watchCurrencyLabel (v: WatchCurrency, coreWord: string): string {
  return v === 'auto' ? 'Automatic' : v === 'div' ? 'Divines' : v === 'core' ? coreWord[0].toUpperCase() + coreWord.slice(1) : 'Both'
}

function core (n: number): string {
  const v = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10
  return v >= 1000 ? v.toLocaleString('en-US') : String(v)
}
function div (n: number): string {
  return n >= 100 ? String(Math.round(n)) : n >= 10 ? (Math.round(n * 10) / 10).toString() : (Math.round(n * 100) / 100).toString()
}

// chaos: the price in the small unit; divine: how many of the small unit one divine is
export function watchPrice (chaos: number, divine: number | null | undefined, mode: WatchCurrency, coreShort: string): { text: string, title: string } {
  const coreText = `${core(chaos)} ${coreShort}`
  if (!divine || divine <= 0) return { text: coreText, title: coreText }
  const divText = `${div(chaos / divine)} div`
  const useDiv = mode === 'div' || (mode === 'auto' && chaos >= divine)
  if (mode === 'both') return { text: `${divText} · ${coreText}`, title: `${divText} · ${coreText} (1 div = ${core(divine)} ${coreShort})` }
  return useDiv
    ? { text: divText, title: `${coreText} (1 div = ${core(divine)} ${coreShort})` }
    : { text: coreText, title: `${divText} (1 div = ${core(divine)} ${coreShort})` }
}
