// Deathloom fork (hotkey consolidation, 2 Dec 2026): one Check key and one Scan key.
// Pure helpers shared by the overlay (renderer) and main; no imports so tests can bundle them.

export type CheckGame = 'poe1' | 'poe2'

// Item classes the map check reads (the item check widget's isMapLike set).
// Categories are ItemCategory values (strings), so this file needs no parser import.
const MAP_LIKE = new Set(['Map', 'Heist Contract', 'Heist Blueprint', 'Invitation', 'Chart'])

export function isMapLike (category: string | undefined, rarity: string | undefined, refName: string | undefined): boolean {
  if (refName === 'Expedition Logbook') return true
  if (!category || !MAP_LIKE.has(category)) return false
  // unique maps are priced like any unique
  return !(category === 'Map' && rarity === 'Unique')
}

// Where the Check key (the price check key) sends the hovered item (3 Dec 2026):
// always the price check first. On maps (PoE1 maps, contracts, blueprints, invitations,
// charts, logbooks), PoE2 waystones and essences (both games), pressing the key again on
// the same item switches to the other view (map mods / waystone mods / essence info),
// and again back to the price.
export type CheckView = 'price' | 'info'
export type ToggleKind = 'map' | 'waystone' | 'essence'

export function toggleKind (
  game: CheckGame,
  text: string,
  item: { category?: string, rarity?: string, refName?: string } | null
): ToggleKind | null {
  const n = itemNameFromText(text)
  if (n && /\bEssence of\b/.test(n.name)) return 'essence'
  if (game === 'poe2') {
    if (/^Item Class: Waystones?\s*$/m.test(text) || (n && /\bWaystone\b/.test(`${n.name} ${n.base ?? ''}`))) return 'waystone'
    return null
  }
  return item && isMapLike(item.category, item.rarity, item.refName) ? 'map' : null
}

// showing: which view of this same item is up now (null: none, or another item)
export function checkView (kind: ToggleKind | null, showing: CheckView | null): CheckView {
  if (!kind) return 'price'
  return showing === 'price' ? 'info' : 'price'
}

// Deathloom fork (Ctrl+D next-press hint, 4 Dec 2026): what pressing the Check key again on
// the same item will show, for the small line under a toggling card. null: no toggle.
export function nextPressHint (kind: ToggleKind | null, view: CheckView): string | null {
  if (!kind) return null
  if (view === 'info') return 'back to the price'
  if (kind === 'map') return 'map check (your mods, build warnings)'
  if (kind === 'waystone') return 'waystone mods (build warnings)'
  return 'essence info'
}

// "Open as…" switch on the price card / map check / loot filter card
export type OpenAsId = 'price' | 'map' | 'loot-filter' | 'board' | 'value-bag' | 'wiki' | 'poedb' | 'coe' | 'similar'

export interface OpenAsOption {
  id: OpenAsId
  label: string
}

const LABELS: Record<OpenAsId, string> = {
  price: 'Price check',
  map: 'Map check',
  'loot-filter': 'Loot filter rule',
  board: "Post to friends' board",
  // backlog #30: running list with a total
  'value-bag': 'Add to value bag',
  wiki: 'Wiki',
  poedb: 'poedb',
  coe: 'Craft of Exile',
  similar: 'Find similar in stash'
}

export function openAsOptions (game: CheckGame, opts: {
  current: OpenAsId | 'info'
  mapLike: boolean
  // Craft of Exile only takes craftable, uncorrupted PoE1 items
  craftable: boolean
  hasName: boolean
}): OpenAsOption[] {
  const ids: OpenAsId[] = ['price']
  if (game === 'poe1' && opts.mapLike) ids.push('map')
  ids.push('loot-filter', 'board', 'value-bag')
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
