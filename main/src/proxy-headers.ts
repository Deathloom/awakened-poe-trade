// Deathloom fork (security baseline 6 Dec 2026): which request headers the local
// /proxy/ route passes on to poe.ninja, pathofexile.com and poeprices.info.
// Only these go through. A phone's request carries the remote-access key in its
// cookie (and, before the page strips it, in the Referer), so cookie, referer and
// authorization must never reach a third-party site. The session's own cookie jar
// (useSessionCookies) supplies the real site cookies, not the browser's.
// Pure logic only (no Electron), tested in tests/proxy-headers.test.mjs.

const FORWARDED_REQUEST_HEADERS = new Set([
  'accept',
  'accept-language',
  'cache-control',
  'content-type',
  'if-modified-since',
  'if-none-match',
  'pragma',
  'x-requested-with'
])

export function forwardedRequestHeaders (
  incoming: Record<string, string | string[] | undefined>
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {}
  for (const key in incoming) {
    const value = incoming[key]
    if (value === undefined) continue
    if (FORWARDED_REQUEST_HEADERS.has(key.toLowerCase())) out[key.toLowerCase()] = value
  }
  return out
}

// Deathloom fork (11 Dec 2026): the shared poe.ninja price lists (proxy-cache.ts)
// are fetched by main for every window, so they must be asked for in full. A window's
// own browser cache adds If-None-Match / If-Modified-Since; poe.ninja then answers
// 304 with no body whenever the list hasn't changed (an unindexed league such as
// PoE2 Standard before 1.0 never changes), which main took for "poe.ninja is down".
const CONDITIONAL_REQUEST_HEADERS = new Set(['if-none-match', 'if-modified-since'])

export function sharedListRequestHeaders (
  incoming: Record<string, string | string[] | undefined>
): Record<string, string | string[]> {
  const out = forwardedRequestHeaders(incoming)
  for (const key of CONDITIONAL_REQUEST_HEADERS) delete out[key]
  return out
}
