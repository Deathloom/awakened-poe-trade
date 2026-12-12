// Deathloom fork (security baseline 6 Dec 2026): a phone opens the page with
// ?key=… once; the server then keeps the key as a cookie. This gives the same URL
// without the key, so it stays out of the address bar, history and Referer.
// The other parameters are kept exactly as written (?desktop stays ?desktop).
// Pure logic only, tested in tests/proxy-headers.test.mjs.

export function urlWithoutKey (href: string): string | undefined {
  const url = new URL(href)
  if (!url.searchParams.has('key')) return undefined
  const rest = url.search.slice(1).split('&').filter(part => part !== '' && part !== 'key' && !part.startsWith('key='))
  return url.pathname + (rest.length ? '?' + rest.join('&') : '') + url.hash
}
