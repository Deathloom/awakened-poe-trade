// Deathloom fork: trade site links (pure, unit-tested in tests/trade-links.test.mjs).

export function isTradeSitePage (url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname === 'www.pathofexile.com' && u.pathname.startsWith('/trade')
  } catch {
    return false
  }
}

// Deathloom fork (PoE2 parity P1): the trade site's pages for each game.
// PoE1 = /trade/…/<league>, PoE2 = /trade2/…/poe2/<league> (same host).
export function tradeSitePages (game: 'poe1' | 'poe2', league: string): { root: string, search: string, exchange: string } {
  const base = 'https://www.pathofexile.com'
  const l = encodeURIComponent(league)
  return game === 'poe2'
    ? { root: `${base}/trade2`, search: `${base}/trade2/search/poe2/${l}`, exchange: `${base}/trade2/exchange/poe2/${l}` }
    : { root: `${base}/trade`, search: `${base}/trade/search/${l}`, exchange: `${base}/trade/exchange/${l}` }
}

// which game a trade site page belongs to (undefined: not a trade page)
export function tradeSiteGame (url: string): 'poe1' | 'poe2' | undefined {
  if (!isTradeSitePage(url)) return undefined
  const path = new URL(url).pathname
  if (path === '/trade2' || path.startsWith('/trade2/')) return 'poe2'
  if (path === '/trade' || path.startsWith('/trade/')) return 'poe1'
  return undefined
}

// Deathloom fork: a pasted trade site search link (PoE1, www.pathofexile.com) ->
// the same link rebuilt from its parts, so nothing else in the text is opened
export function parseTradeLink (text: string): { url: string, kind: 'search' | 'exchange', league: string, id: string } | null {
  const m = /^\s*(?:https?:\/\/)?(?:www\.)?pathofexile\.com\/trade\/(search|exchange)\/([^/?#\s]{1,60})\/([A-Za-z0-9]{4,40})\/?(?:[?#]\S*)?\s*$/i.exec(text)
  if (!m) return null
  let league: string
  try { league = decodeURIComponent(m[2]) } catch { return null }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f/\\]/.test(league)) return null
  const kind = m[1].toLowerCase() as 'search' | 'exchange'
  return { url: `https://www.pathofexile.com/trade/${kind}/${encodeURIComponent(league)}/${m[3]}`, kind, league, id: m[3] }
}
