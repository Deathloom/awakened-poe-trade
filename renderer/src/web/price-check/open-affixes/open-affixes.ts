// Deathloom fork (30 Dec 2026, idea D7): "2 open prefixes, 1 open suffix" on magic and rare gear
// and jewels, from the advanced item text (Ctrl+Alt+C), which names each modifier's prefix or
// suffix. Shown only when every counted modifier says which it is. Pure: tests/open-affixes.test.mjs.

export interface AffixMod { type: string, generation?: string }
export interface AffixItem {
  rarity?: string
  category?: string
  isUnidentified?: boolean
  isCorrupted?: boolean | object
  isMirrored?: boolean
  isUnmodifiable?: boolean
  mods: readonly AffixMod[]
}

// both games' category names (PoE1 "One-Handed Axe", PoE2 "One Hand Axe" and so on)
const GEAR = new Set([
  'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Shield', 'Amulet', 'Belt', 'Ring', 'Quiver',
  'Claw', 'Bow', 'Sceptre', 'Wand', 'Staff', 'Warstaff', 'Dagger', 'Rune Dagger',
  'One-Handed Axe', 'Two-Handed Axe', 'One-Handed Mace', 'Two-Handed Mace', 'One-Handed Sword', 'Two-Handed Sword',
  'One Hand Axe', 'Two Hand Axe', 'One Hand Mace', 'Two Hand Mace', 'One Hand Sword', 'Two Hand Sword',
  'Crossbow', 'Focus', 'Spear', 'Flail', 'Buckler', 'Targe', 'CrestShield', 'TrapTool'
])
const JEWELS = new Set(['Jewel', 'Abyss Jewel'])
// modifier kinds that take a prefix or suffix slot
const COUNTED = new Set(['explicit', 'crafted', 'fractured', 'desecrated', 'veiled'])

export interface OpenAffixes { prefix: number, suffix: number, maxEach: number }

export function openAffixes (item: AffixItem): OpenAffixes | null {
  if (item.isUnidentified || item.isCorrupted || item.isMirrored || item.isUnmodifiable) return null
  const cat = item.category ?? ''
  let maxEach: number
  if (item.rarity === 'Magic' && (GEAR.has(cat) || JEWELS.has(cat))) maxEach = 1
  else if (item.rarity === 'Rare' && GEAR.has(cat)) maxEach = 3
  else if (item.rarity === 'Rare' && JEWELS.has(cat)) maxEach = 2
  else return null
  let prefix = 0
  let suffix = 0
  for (const m of item.mods) {
    if (!COUNTED.has(m.type)) continue
    if (m.generation === 'prefix') prefix++
    else if (m.generation === 'suffix') suffix++
    else return null
  }
  if (prefix + suffix === 0) return null
  return { prefix: Math.max(0, maxEach - prefix), suffix: Math.max(0, maxEach - suffix), maxEach }
}

const plural = (n: number, w: string) => `${n} open ${w}${n === 1 ? '' : 'es'}`
export function openAffixText (o: OpenAffixes): string {
  if (o.prefix === 0 && o.suffix === 0) return 'No open prefix or suffix'
  return `${plural(o.prefix, 'prefix')}, ${o.suffix} open suffix${o.suffix === 1 ? '' : 'es'}`
}
