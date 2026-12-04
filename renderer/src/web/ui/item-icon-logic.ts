// Deathloom fork (item icons, 4 Dec 2026): pure helpers for ItemIcon (no Vue, no data),
// unit-tested in tests/item-icon.test.mjs. Only https://web.poecdn.com URLs pass.
export type IconNs = 'ITEM' | 'UNIQUE' | 'DIVINATION_CARD' | 'GEM' | 'CAPTURED_BEAST'
const ALL_NS: readonly IconNs[] = ['ITEM', 'UNIQUE', 'DIVINATION_CARD', 'GEM', 'CAPTURED_BEAST']

const ICON_HOST = 'web.poecdn.com'

// only https://web.poecdn.com/… image URLs; anything else (other hosts, data:, file:,
// relative paths, PoE2's "%NOT_FOUND%") gives undefined = the empty fallback
export function safeIconUrl (url: string | undefined | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' || u.hostname !== ICON_HOST || u.username || u.password || u.port) return undefined
    return u.href
  } catch { return undefined }
}

// "Mageblood (Heavy Belt)", "Divine Orb ×3", "3x Chaos Orb" → the bare item name
export function iconLookupName (name: string): string {
  return name
    .replace(/^\s*\d+\s*[x×]\s+/i, '')
    .replace(/\s*[x×]\s*\d+\s*$/i, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()
}

export type Finder = (ns: IconNs, name: string) => Array<{ icon: string }> | undefined

// whisper item text "Mageblood Heavy Belt" / "level 21 Arc": the names to try, longest
// first (whole text, then shorter word prefixes, then the base suffixes)
export function whisperNames (text: string): string[] {
  const words = iconLookupName(text).replace(/^level \d+\s+(\d+% )?/i, '').split(/\s+/).filter(Boolean).slice(0, 8)
  const out: string[] = []
  for (let n = words.length; n >= 1; n--) {
    out.push(words.slice(0, n).join(' '))
  }
  for (let i = 1; i < words.length - 1; i++) out.push(words.slice(i).join(' '))
  return [...new Set(out)]
}

// whisper / ledger price currency ("divine", "chaos", "exalted"…) → item name
const CURRENCY_NAMES: Record<string, string> = {
  chaos: 'Chaos Orb',
  divine: 'Divine Orb',
  exalted: 'Exalted Orb',
  mirror: 'Mirror of Kalandra',
  alch: 'Orb of Alchemy',
  alchemy: 'Orb of Alchemy',
  regal: 'Regal Orb',
  vaal: 'Vaal Orb',
  annul: 'Orb of Annulment',
  chance: 'Orb of Chance',
  gcp: "Gemcutter's Prism"
}
export function currencyItemName (currency: string | undefined | null): string | undefined {
  if (!currency) return undefined
  const c = currency.toLowerCase().replace(/\s+orbs?$/, '').trim()
  return CURRENCY_NAMES[c] ?? CURRENCY_NAMES[c.replace(/s$/, '')]
}

// pure lookup (unit-tested): first namespace whose record has a usable icon
export function findIcon (name: string, finders: Finder[], ns?: IconNs | readonly IconNs[]): string | undefined {
  const bare = iconLookupName(name)
  if (!bare) return undefined
  const order = ns == null ? ALL_NS : (typeof ns === 'string' ? [ns, ...ALL_NS.filter(n => n !== ns)] : ns)
  for (const n of order) {
    for (const find of finders) {
      let recs: Array<{ icon: string }> | undefined
      try { recs = find(n, bare) } catch { recs = undefined }
      for (const r of recs ?? []) {
        const url = safeIconUrl(r.icon)
        if (url) return url
      }
    }
  }
  return undefined
}

// a poe.ninja listing's ns ("ITEM", "UNIQUE"…) when it's one we look icons up in
export function asIconNs (ns: string | undefined | null): IconNs | undefined {
  return ALL_NS.includes(ns as IconNs) ? ns as IconNs : undefined
}
