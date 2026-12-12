// Deathloom fork (item type tags, 3 Dec 2026): what kind of item a reward / drop is
// (Currency, Divination card, Unique, Fragment, Oil, Map, Essence…), for the coloured
// type chips in Profit → Content value and Advisor → Mechanic drops. Taken from the
// item's poe.ninja category (PoE1 and PoE2 slugs), then its overview type, then its
// namespace. Pure logic, unit-tested in tests/content-value.test.mjs.

export type ItemKind =
  'currency' | 'card' | 'unique' | 'fragment' | 'map' | 'oil' | 'essence' | 'delirium' |
  'scarab' | 'fossil' | 'gem' | 'omen' | 'rune' | 'catalyst' | 'jewel' | 'base' |
  'beast' | 'anoint' | 'rare' | 'other'

export interface KindInfo {
  label: string
  // chip colour, "r g b" (used as rgb(var(--chip)))
  rgb: string
}

// order = order of the filter chips
export const ITEM_KINDS: Record<ItemKind, KindInfo> = {
  currency: { label: 'Currency', rgb: '226 190 110' },
  card: { label: 'Div card', rgb: '125 190 255' },
  unique: { label: 'Unique', rgb: '236 140 70' },
  fragment: { label: 'Fragment', rgb: '251 146 160' },
  map: { label: 'Map', rgb: '190 200 215' },
  oil: { label: 'Oil', rgb: '45 212 191' },
  essence: { label: 'Essence', rgb: '232 140 250' },
  delirium: { label: 'Delirium', rgb: '200 170 255' },
  scarab: { label: 'Scarab', rgb: '190 230 90' },
  fossil: { label: 'Fossil', rgb: '214 175 130' },
  gem: { label: 'Gem', rgb: '80 220 160' },
  omen: { label: 'Omen', rgb: '255 120 120' },
  rune: { label: 'Rune', rgb: '150 170 200' },
  catalyst: { label: 'Catalyst', rgb: '250 215 60' },
  jewel: { label: 'Jewel', rgb: '120 210 240' },
  base: { label: 'Base', rgb: '170 170 170' },
  beast: { label: 'Beast', rgb: '200 120 90' },
  anoint: { label: 'Anoint', rgb: '110 231 200' },
  rare: { label: 'Rare item', rgb: '250 240 120' },
  other: { label: 'Other', rgb: '140 140 150' }
}

// poe.ninja page slug → kind (PoE1 and PoE2)
const BY_CATEGORY: Record<string, ItemKind> = {
  'currency': 'currency',
  'fragments': 'fragment',
  'delirium-orbs': 'delirium',
  'liquid-emotions': 'delirium',
  'scarabs': 'scarab',
  'threads': 'scarab',
  'fossils': 'fossil',
  'resonators': 'fossil',
  'oils': 'oil',
  'essences': 'essence',
  'maps': 'map',
  'blighted-maps': 'map',
  'blight-ravaged-maps': 'map',
  'valdo-maps': 'map',
  'divination-cards': 'card',
  'skill-gems': 'gem',
  'imbued-gems': 'gem',
  'uncut-gems': 'gem',
  'lineage-support-gems': 'gem',
  'omens': 'omen',
  'runes': 'rune',
  'soul-cores': 'rune',
  'idols': 'rune',
  'runegrafts': 'rune',
  'tattoos': 'rune',
  'breach-catalyst': 'catalyst',
  'cluster-jewels': 'jewel',
  'base-types': 'base',
  'beasts': 'beast',
  'vials': 'currency',
  'temples': 'map',
  'abyssal-bones': 'currency'
}

// poe.ninja overview type → kind, when a listing has no category
const BY_TYPE: Record<string, ItemKind> = {
  Currency: 'currency',
  Fragment: 'fragment',
  Fragments: 'fragment',
  DeliriumOrb: 'delirium',
  Delirium: 'delirium',
  Scarab: 'scarab',
  Thread: 'scarab',
  Fossil: 'fossil',
  Resonator: 'fossil',
  Oil: 'oil',
  Essence: 'essence',
  Essences: 'essence',
  Map: 'map',
  BlightedMap: 'map',
  BlightRavagedMap: 'map',
  ValdoMap: 'map',
  DivinationCard: 'card',
  SkillGem: 'gem',
  ImbuedGem: 'gem',
  UncutGems: 'gem',
  LineageSupportGems: 'gem',
  Omen: 'omen',
  Ritual: 'omen',
  Runes: 'rune',
  SoulCores: 'rune',
  Idols: 'rune',
  Breach: 'catalyst',
  ClusterJewel: 'jewel',
  BaseType: 'base',
  Beast: 'beast',
  Vial: 'currency',
  IncursionTemple: 'map',
  Abyss: 'currency'
}

export function itemKindOf (p: { ns?: string, category?: string, type?: string } | null | undefined): ItemKind {
  if (!p) return 'other'
  if (p.ns === 'UNIQUE' || p.category?.startsWith('unique-') || p.type?.startsWith('Unique')) return 'unique'
  if (p.category && BY_CATEGORY[p.category]) return BY_CATEGORY[p.category]
  if (p.type && BY_TYPE[p.type]) return BY_TYPE[p.type]
  if (p.ns === 'DIVINATION_CARD') return 'card'
  if (p.ns === 'GEM') return 'gem'
  if (p.ns === 'CAPTURED_BEAST') return 'beast'
  if (p.ns === 'CLUSTER') return 'jewel'
  if (p.ns === 'VALDO_MAP') return 'map'
  return 'other'
}

// the kinds present in a list, in ITEM_KINDS order, with how many of each
export function kindCounts (kinds: readonly ItemKind[]): Array<{ kind: ItemKind, count: number }> {
  const n = new Map<ItemKind, number>()
  for (const k of kinds) n.set(k, (n.get(k) ?? 0) + 1)
  return (Object.keys(ITEM_KINDS) as ItemKind[]).filter(k => n.has(k)).map(kind => ({ kind, count: n.get(kind)! }))
}

// fallback when an item has no poe.ninja line today: guess from its name
// (the chip still shows a type while prices are loading or the item isn't listed)
const BY_NAME: Array<[RegExp, ItemKind]> = [
  [/ Oil$/, 'oil'],
  [/Essence of |^Remnant of Corruption$/, 'essence'],
  [/ Map$/, 'map'],
  [/Splinter|Breachstone|^Simulacrum$|Fragment|^Blessing of /, 'fragment'],
  [/Delirium Orb$|^(Diluted|Liquid|Concentrated) /, 'delirium'],
  [/ Scarab( of .+)?$|^Thread of /, 'scarab'],
  [/ Fossil$| Resonator$/, 'fossil'],
  [/^Omen of /, 'omen'],
  [/ Catalyst$/, 'catalyst'],
  [/ (Orb|Shard)$|^Orb of /, 'currency']
]

export function itemKindByName (name: string): ItemKind {
  return BY_NAME.find(([re]) => re.test(name))?.[1] ?? 'other'
}
