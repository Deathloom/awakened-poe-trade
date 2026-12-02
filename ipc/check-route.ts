// Deathloom fork (hotkey consolidation, 2 Dec 2026): one Check key and one Scan key.
// Pure helpers shared by the overlay (renderer) and main; no imports so tests can bundle them.

export type CheckGame = 'poe1' | 'poe2'
export type CheckRoute = 'price' | 'map'

// Item classes the map check reads (the item check widget's isMapLike set).
// Categories are ItemCategory values (strings), so this file needs no parser import.
const MAP_LIKE = new Set(['Map', 'Heist Contract', 'Heist Blueprint', 'Invitation', 'Chart'])

export function isMapLike (category: string | undefined, rarity: string | undefined, refName: string | undefined): boolean {
  if (refName === 'Expedition Logbook') return true
  if (!category || !MAP_LIKE.has(category)) return false
  // unique maps are priced like any unique
  return !(category === 'Map' && rarity === 'Unique')
}

// Where the Check key (the price check key) sends the hovered item.
// PoE1 maps and similar: the map check first (prices one click away).
// PoE2: always the price card (no PoE2 map check yet; waystone warnings are in the price check).
export function checkRoute (
  game: CheckGame,
  item: { category?: string, rarity?: string, refName?: string } | null,
  forcePrice = false
): CheckRoute {
  if (forcePrice || game === 'poe2' || !item) return 'price'
  return isMapLike(item.category, item.rarity, item.refName) ? 'map' : 'price'
}

// "Open as…" switch on the price card / map check / loot filter card
export type OpenAsId = 'price' | 'map' | 'loot-filter' | 'board' | 'wiki' | 'poedb' | 'coe' | 'similar'

export interface OpenAsOption {
  id: OpenAsId
  label: string
}

const LABELS: Record<OpenAsId, string> = {
  price: 'Price check',
  map: 'Map check',
  'loot-filter': 'Loot filter rule',
  board: "Post to friends' board",
  wiki: 'Wiki',
  poedb: 'poedb',
  coe: 'Craft of Exile',
  similar: 'Find similar in stash'
}

export function openAsOptions (game: CheckGame, opts: {
  current: OpenAsId
  mapLike: boolean
  // Craft of Exile only takes craftable, uncorrupted PoE1 items
  craftable: boolean
  hasName: boolean
}): OpenAsOption[] {
  const ids: OpenAsId[] = ['price']
  if (game === 'poe1' && opts.mapLike) ids.push('map')
  ids.push('loot-filter', 'board')
  if (opts.hasName) ids.push('wiki', 'poedb')
  if (game === 'poe1' && opts.craftable) ids.push('coe')
  if (opts.hasName) ids.push('similar')
  return ids.filter(id => id !== opts.current).map(id => ({ id, label: LABELS[id] }))
}

// Name and base type from copied item text, for items the PoE1 parser can't read
// (PoE2 items, unknown items). Rarity line, then name, then base (rare / unique only).
export function itemNameFromText (text: string): { name: string, base: string | null } | null {
  const lines = text.split(/\r?\n/).map(l => l.trim())
  const r = lines.findIndex(l => /^Rarity: /.test(l))
  if (r < 0) return null
  const name = lines[r + 1]
  if (!name || name.startsWith('--------')) return null
  const next = lines[r + 2]
  const base = next && !next.startsWith('--------') ? next : null
  return { name, base }
}

// Wiki page name: uniques by name, everything else by base type
export function refNameFromText (text: string): string | null {
  const n = itemNameFromText(text)
  if (!n) return null
  const unique = /^Rarity: Unique/m.test(text)
  return unique ? n.name : (n.base ?? n.name)
}

export function wikiUrl (game: CheckGame, refName: string): string {
  const host = game === 'poe2' ? 'www.poe2wiki.net' : 'www.poewiki.net'
  return `https://${host}/wiki/${encodeURIComponent(refName.replaceAll(' ', '_'))}`
}

export function poedbUrl (game: CheckGame, lang: string, refName: string): string {
  const slug = encodeURIComponent(refName.replaceAll("'", '').replaceAll(' ', '_'))
  return `https://${game === 'poe2' ? 'poe2db.tw' : 'poedb.tw'}/${lang}/${slug}`
}

// Scan key: the map scan read something that looks like a map / waystone / tablet tooltip;
// otherwise the essence scan runs on the same screenshot.
const MAP_TOOLTIP = /(Map Tier|Waystone Tier|Item Quantity|Item Rarity|Pack Size|Monsters? |Players |Area |Unique Boss)/i
export function looksLikeMapTooltip (lines: string[]): boolean {
  return lines.some(l => MAP_TOOLTIP.test(l))
}
