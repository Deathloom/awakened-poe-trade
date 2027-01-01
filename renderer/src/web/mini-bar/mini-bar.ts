// Deathloom fork (1 Jan 2027, 3 Dec list #15): the mini bar. One line over the game for people
// who don't want panels: the divine ratio, the league, and the last price check's answer.
// Off unless you turn it on (Settings → Panels, Cards). Pure parts tested in tests/mini-bar.test.mjs.

const ON_KEY = 'deathloom.mini-bar.on.v1'
export const MINI_BAR_ON_KEY = ON_KEY
export function miniBarOn (): boolean {
  try { return localStorage.getItem(ON_KEY) === '1' } catch { return false }
}
export function setMiniBarOn (on: boolean) {
  try { localStorage.setItem(ON_KEY, on ? '1' : '0') } catch {}
}

export interface LastCheck { name: string, text: string, at: number }

// the newest "Last time" memo (last-checked.ts store: key -> { text, at }), named like Market → Checked
export function lastCheck (store: Record<string, { text: string, at: number }>): LastCheck | null {
  let best: LastCheck | null = null
  for (const [key, m] of Object.entries(store)) {
    if (!m || typeof m.text !== 'string' || typeof m.at !== 'number') continue
    if (best && m.at <= best.at) continue
    const hash = key.indexOf('#')
    const bar = key.lastIndexOf('|')
    const name = hash > 0 ? key.slice(0, hash) : bar > 0 ? key.slice(0, bar) : key
    best = { name, text: m.text, at: m.at }
  }
  return best
}

// "1 div = 1,930 ex"
export function ratioText (divine: number | null | undefined, coreShort: string): string | null {
  if (!divine || divine <= 0) return null
  return `1 div = ${Math.round(divine).toLocaleString('en-US')} ${coreShort}`
}

// keep the bar one line: long item names and answers are cut
export function clip (s: string, n: number): string {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}
