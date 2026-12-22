// Deathloom fork (Gerhard 19 Dec 2026): the build gear Trade and Upgrade buttons
// search instant buyouts and leave the trade site's Miscellaneous yes/no filters at
// Any. The price check fills those from the item it reads (a build item that is not
// corrupted gets Corrupted: No, Mirrored: No and, in PoE2, Sanctified: No), which hid
// corrupted copies that would do the job. Numbers (gem level, item level, quality)
// stay. Used by gear-actions.ts (PoE1) and poe2-gear-trade.ts (PoE2).

type FilterGroups = Record<string, { filters?: Record<string, unknown> } | undefined>

/** Removes the Miscellaneous group's yes/no choices from a trade query, in place. */
export function clearMiscChoices<T extends { query: { filters?: object } }> (body: T): T {
  const filters = body.query.filters as FilterGroups | undefined
  const group = filters?.misc_filters
  if (!filters || !group?.filters) return body
  const kept = Object.entries(group.filters).filter(([, value]) =>
    !(value != null && typeof value === 'object' && 'option' in value))
  if (kept.length) {
    group.filters = Object.fromEntries(kept)
  } else {
    delete filters.misc_filters
  }
  return body
}

export type DefenceKey = 'ar' | 'ev' | 'es'

// Deathloom fork (Gerhard 19 Dec 2026): PoB-PoE2 still names some bases by names the
// game changed in 1.0 (its "Torment Jacket" is not a base the trade site or the PoE2
// data knows). A trade search with such a base name fails on the site ("Failed to load
// search state. The search is no longer valid."), and the price check can't read the
// item. This puts a known base of the same item class and defences in its place, so the
// mods can be read; the search then leaves the base name out (any base of this kind).
// pick gets the Item Class and the defences the item shows. Rare and normal items only
// (a magic item's base is inside its name; a unique is found by its name).
export function standInBaseText (text: string, pick: (itemClass: string, defences: DefenceKey[]) => string | undefined): string | null {
  const lines = text.split(/\r?\n/)
  const cls = lines.findIndex(l => l.startsWith('Item Class: '))
  const r = lines.findIndex(l => l.startsWith('Rarity: '))
  if (cls < 0 || r < 0) return null
  const rarity = lines[r].slice('Rarity: '.length).trim()
  const at = rarity === 'Rare' ? r + 2 : (rarity === 'Normal' ? r + 1 : -1)
  if (at < 0 || !lines[at]?.trim() || lines[at].startsWith('--')) return null
  const defences: DefenceKey[] = []
  if (lines.some(l => l.startsWith('Armour: '))) defences.push('ar')
  if (lines.some(l => l.startsWith('Evasion Rating: '))) defences.push('ev')
  if (lines.some(l => l.startsWith('Energy Shield: '))) defences.push('es')
  const base = pick(lines[cls].slice('Item Class: '.length).trim(), defences)
  if (!base) return null
  const out = lines.slice()
  out[at] = base
  return out.join('\n')
}
