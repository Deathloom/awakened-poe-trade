// Deathloom fork: one registry for Orbhoarder's own icon set and the few
// GGG item icons the app shows.
//
// - Our icons (renderer/public/icons, made by tools/gen-icons.mjs) are
//   original art: never bundle or trace GGG art.
// - Currency icons are GGG's, loaded at run time from web.poecdn.com (the
//   same URLs the trade site and poe.ninja hand out); nothing is bundled.
//   When the CDN can't be reached, installIconFallback() swaps in our glyph.
import { ICON_NAMES, type IconName } from './icon-names'

export { ICON_NAMES, type IconName }

const KNOWN = new Set<string>(ICON_NAMES)

/** URL of one of our icons; an unknown name gets the plain glyph */
export function iconUrl (name: string): string {
  const n = name.toLowerCase()
  return `/icons/${KNOWN.has(n) ? n : 'glyph'}.svg`
}

export type CurrencyIcon = 'chaos' | 'divine' | 'exalted' | 'wisdom'

const CDN = 'https://web.poecdn.com/gen/image/'
const CURRENCY: Record<1 | 2, Record<CurrencyIcon, string>> = {
  1: {
    chaos: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lSZXJvbGxSYXJlIiwic2NhbGUiOjF9XQ/46a2347805/CurrencyRerollRare.png',
    divine: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lNb2RWYWx1ZXMiLCJzY2FsZSI6MX1d/ec48896769/CurrencyModValues.png',
    exalted: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lBZGRNb2RUb1JhcmUiLCJzY2FsZSI6MX1d/33f2656aea/CurrencyAddModToRare.png',
    wisdom: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lJZGVudGlmaWNhdGlvbiIsInNjYWxlIjoxfV0/c2d03ed3fd/CurrencyIdentification.png'
  },
  2: {
    chaos: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lSZXJvbGxSYXJlIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/c0ca392a78/CurrencyRerollRare.png',
    divine: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lNb2RWYWx1ZXMiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/2986e220b3/CurrencyModValues.png',
    exalted: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lBZGRNb2RUb1JhcmUiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/ad7c366789/CurrencyAddModToRare.png',
    wisdom: CDN + 'WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lJZGVudGlmaWNhdGlvbiIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/884f7bc58b/CurrencyIdentification.png'
  }
}

/** GGG's currency icon (run time, from the CDN) for PoE1 or PoE2 */
export function currencyIcon (kind: CurrencyIcon, game: 1 | 2 = 1): string {
  return CURRENCY[game][kind]
}

const FALLBACK_BY_URL = new Map<string, string>()
for (const game of [1, 2] as const) {
  for (const [kind, url] of Object.entries(CURRENCY[game])) {
    FALLBACK_BY_URL.set(url, iconUrl(kind))
  }
}

/** our stand-in for a GGG CDN icon that failed to load */
export function cdnFallback (src: string): string {
  return FALLBACK_BY_URL.get(src) ?? iconUrl('orb')
}

/**
 * Offline or CDN down: any <img> from web.poecdn.com that fails to load shows
 * our own glyph instead of a broken image. Once per image, so no loops.
 */
export function installIconFallback (doc: Document = document) {
  doc.addEventListener('error', (ev) => {
    const el = ev.target
    if (!(el instanceof HTMLImageElement)) return
    if (el.dataset.ohFallback || !el.src.startsWith('https://web.poecdn.com/')) return
    el.dataset.ohFallback = '1'
    el.src = cdnFallback(el.src)
  }, true)
}
