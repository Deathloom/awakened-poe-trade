// Deathloom fork (Content value wave 3, 4 Dec 2026): Delve, PoE1 only (PoE2 has no
// Azurite Mine). Fossils and resonators straight from today's poe.ninja lists (no names to
// keep up to date), the Delve-only cards (same list as Advisor → Mechanic drops) and Aul's
// Uprising. Pure data, checked in tests/content-value.test.mjs.
import type { ContentDef, ContentRow } from './content-value'

const CARDS: Array<[string, string]> = [
  ['Dark Temptation', 'hidden chests in the Azurite Mine.'],
  ['Gemcutter\'s Mercy', 'gem chests in the Azurite Mine.'],
  ['Remembrance', 'jewellery chests in Primeval Ruins, Abyssal City and Vaal Outpost biomes.'],
  ['Desecrated Virtue', 'the Vaal city boss in the Azurite Mine.'],
  ['Luminous Trove', 'the Azurite Mine.'],
  ['Dark Dreams', 'the Rogue Exile in the Azurite Mine.'],
  ['The Bones', 'the Rogue Exile in the Azurite Mine.']
]

const rows: ContentRow[] = [
  {
    id: 'unique:Aul\'s Uprising',
    label: 'Aul\'s Uprising',
    tier: 'City boss',
    reward: [{ name: 'Aul\'s Uprising', qty: 1 }],
    cost: [],
    howTo: 'Drops from Aul, the Crystal King, at the end of the Crystal city (Abyssal City biome deep in the mine). Value is the cheapest aura; the wanted auras (Determination, Grace, Hatred…) sell for much more.'
  },
  ...CARDS.map(([name, from]): ContentRow => ({ id: `card:${name}`, label: name, tier: 'Card', reward: [{ name, qty: 1 }], cost: [], howTo: `Drops from ${from}` }))
]

export const DELVE_CONTENT: ContentDef = {
  id: 'delve',
  name: 'Delve',
  game: 'poe1',
  summary: 'Niko leaves Voltaxic Sulphite in maps; it fuels the cart in the Azurite Mine. Push depth for fossil and resonator walls, hidden chests and the city bosses.',
  farm: [
    'Spec the Delve atlas passives (more Sulphite) and pick up every Sulphite deposit in maps.',
    'In the mine, follow the cart and break the walls marked as fossil, resonator or currency chests; flares and dynamite reveal hidden ones.',
    'Go deeper for better fossils (the expensive ones only drop past a certain depth) and the city bosses.',
    'Sell fossils and resonators in bulk; the top of this list is what to look for.'
  ],
  sources: [
    { label: 'Delve (poewiki)', url: 'https://www.poewiki.net/wiki/Delve' },
    { label: 'Fossils (poe.ninja)', url: 'https://poe.ninja/poe1/economy/fossils' }
  ],
  updated: '2026-12-04',
  hint: 'Fossils and resonators are today\'s poe.ninja lists (top 20 / top 6). Click a row for how to get it.',
  rows,
  ninjaRows: [
    { type: 'Fossil', top: 20, tier: 'Fossil', howTo: 'Fossil walls and fossil chests in the Azurite Mine (some only past a set depth). Used with resonators for fossil crafting; sell in bulk.' },
    { type: 'Resonator', top: 6, tier: 'Resonator', howTo: 'Resonator chests in the Azurite Mine. Holds fossils for crafting; sell in bulk.' }
  ]
}
