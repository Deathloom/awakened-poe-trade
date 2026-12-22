// Deathloom fork (100 ideas #1, #10): Market → Checked.
// - Price checks: what the price line said for each item you checked (the "Last time"
//   memos, newest 300, last-checked.ts), newest first and searchable.
// - Trade searches: the last 20 trade site searches you opened from a price check, to
//   open again. Only trade site addresses on GGG's own hosts are kept.
// Per game, this PC only. Pure (tested in tests/check-history.test.mjs).

export interface CheckRow { key: string, name: string, rarity: string, text: string, at: number }

// itemMemoKey: "Name|Rarity" (by name) or "Name#hash" (rares and magic items, by full text)
export function checkRows (store: Record<string, { text: string, at: number }>, q = ''): CheckRow[] {
  const want = q.trim().toLowerCase()
  const rows: CheckRow[] = []
  for (const [key, m] of Object.entries(store)) {
    const hash = key.indexOf('#')
    const bar = key.lastIndexOf('|')
    const name = hash > 0 ? key.slice(0, hash) : bar > 0 ? key.slice(0, bar) : key
    const rarity = hash > 0 ? 'Rare or magic' : bar > 0 ? key.slice(bar + 1) : ''
    if (want && !name.toLowerCase().includes(want) && !m.text.toLowerCase().includes(want)) continue
    rows.push({ key, name, rarity, text: m.text, at: m.at })
  }
  return rows.sort((a, b) => b.at - a.at)
}

export const TRADE_SEARCHES_KEY = 'orbhoarder-local.trade-searches.v1'
export const MAX_SEARCHES = 20
export interface TradeSearch { url: string, label: string, at: number }

const HOSTS = ['www.pathofexile.com', 'ru.pathofexile.com', 'pathofexile.tw', 'poe.kakaogames.com']
export function isTradeSearchUrl (url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && HOSTS.includes(u.hostname) && /^\/trade2?\/(search|exchange)\//.test(u.pathname) && url.length <= 8000
  } catch { return false }
}

// what the search was for, from its query: the item name, else its type, else the league page
export function tradeSearchLabel (url: string): string {
  try {
    const u = new URL(url)
    const q = u.searchParams.get('q')
    if (q) {
      const v = JSON.parse(q) as { query?: { name?: unknown, type?: unknown } }
      const pick = (x: unknown) => typeof x === 'string' ? x : (x && typeof x === 'object' && typeof (x as { option?: unknown }).option === 'string') ? (x as { option: string }).option : ''
      const name = pick(v.query?.name)
      const type = pick(v.query?.type)
      const label = name && type ? `${name} ${type}` : name || type
      // eslint-disable-next-line no-control-regex
      if (label) return label.replace(/[\u0000-\u001f]+/g, ' ').slice(0, 80)
    }
    return u.pathname.includes('/exchange/') ? 'Bulk exchange search' : 'Trade search'
  } catch { return 'Trade search' }
}

export function parseSearches (raw: string | null): TradeSearch[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    if (!Array.isArray(v)) return []
    return v.flatMap((x): TradeSearch[] => {
      const o = (x ?? {}) as Record<string, unknown>
      if (typeof o.url !== 'string' || !isTradeSearchUrl(o.url)) return []
      // eslint-disable-next-line no-control-regex
      const label = typeof o.label === 'string' ? o.label.replace(/[\u0000-\u001f]+/g, ' ').slice(0, 80) : tradeSearchLabel(o.url)
      return [{ url: o.url, label, at: typeof o.at === 'number' && o.at > 0 ? o.at : 0 }]
    }).slice(0, MAX_SEARCHES)
  } catch { return [] }
}

// newest first, the same address once
export function pushSearch (list: readonly TradeSearch[], url: string, at: number): TradeSearch[] {
  if (!isTradeSearchUrl(url)) return [...list]
  return [{ url, label: tradeSearchLabel(url), at }, ...list.filter(s => s.url !== url)].slice(0, MAX_SEARCHES)
}
