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

// Deathloom fork (11 Dec 2026): trade search by item type only (Market → Shopping gem rows),
// instant buyout (Gerhard 19 Dec 2026, was online), cheapest first, on the trade site of the game being played. PoE1 keeps its
// realm's host (getTradeEndpoint); PoE2's trade2 lives on www.pathofexile.com.
export function tradeTypeSearchUrl (game: 'poe1' | 'poe2', league: string, type: string, poe1Host = 'www.pathofexile.com'): string {
  const query = { query: { status: { option: 'securable' }, type, stats: [{ type: 'and', filters: [] }] }, sort: { price: 'asc' } }
  return game === 'poe2'
    ? `${tradeSitePages('poe2', league).search}?q=${encodeURIComponent(JSON.stringify(query))}`
    : `https://${poe1Host}/trade/search/${league}?q=${JSON.stringify(query)}`
}

// which game a trade site page belongs to (undefined: not a trade page)
export function tradeSiteGame (url: string): 'poe1' | 'poe2' | undefined {
  if (!isTradeSitePage(url)) return undefined
  const path = new URL(url).pathname
  if (path === '/trade2' || path.startsWith('/trade2/')) return 'poe2'
  if (path === '/trade' || path.startsWith('/trade/')) return 'poe1'
  return undefined
}

// Deathloom fork: a pasted trade site search link (www.pathofexile.com) ->
// the same link rebuilt from its parts, so nothing else in the text is opened.
// PoE1: /trade/search/<league>/<id>; PoE2: /trade2/search/poe2/<league>/<id>.
export function parseTradeLink (text: string): { url: string, kind: 'search' | 'exchange', league: string, id: string, game: 'poe1' | 'poe2' } | null {
  const m = /^\s*(?:https?:\/\/)?(?:www\.)?pathofexile\.com\/(trade2?)\/(search|exchange)\/(?:(poe2)\/)?([^/?#\s]{1,60})\/([A-Za-z0-9]{4,40})\/?(?:[?#]\S*)?\s*$/i.exec(text)
  if (!m) return null
  const game = m[1].toLowerCase() === 'trade2' ? 'poe2' : 'poe1'
  // trade2 links always carry the poe2 realm part; PoE1 links never do
  if ((game === 'poe2') !== (m[3] != null)) return null
  let league: string
  try { league = decodeURIComponent(m[4]) } catch { return null }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f/\\]/.test(league)) return null
  const kind = m[2].toLowerCase() as 'search' | 'exchange'
  const path = game === 'poe2' ? `trade2/${kind}/poe2` : `trade/${kind}`
  return { url: `https://www.pathofexile.com/${path}/${encodeURIComponent(league)}/${m[5]}`, kind, league, id: m[5], game }
}
