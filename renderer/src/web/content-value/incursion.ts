// Deathloom fork (Content value wave 3, 4 Dec 2026): Incursion, PoE1 only (PoE2 has no
// Temple of Atzoatl). Main money: the 9 Vials turn Temple uniques into their upgraded
// version at the Altar of Corruption (list from poedb / poewiki, 9 vials, Transcendence
// covers the three Tempered jewels), so each upgrade is a profit row: upgraded unique −
// (base unique + vial). Plus a whole Temple (Chronicle of Atzoatl, cheapest listed) and
// the Incursion cards. Pure data, checked in tests/content-value.test.mjs.
import type { ContentDef, ContentRow } from './content-value'

// vial, base unique, upgraded unique
export const VIAL_UPGRADES: Array<[string, string, string]> = [
  ['Vial of Awakening', 'Apep\'s Slumber', 'Apep\'s Supremacy'],
  ['Vial of Consequence', 'Coward\'s Chains', 'Coward\'s Legacy'],
  ['Vial of Dominance', 'Architect\'s Hand', 'Slavedriver\'s Hand'],
  ['Vial of Fate', 'Story of the Vaal', 'Fate of the Vaal'],
  ['Vial of Sacrifice', 'Soul Catcher', 'Soul Ripper'],
  ['Vial of Summoning', 'Mask of the Spirit Drinker', 'Mask of the Stitched Demon'],
  ['Vial of the Ghost', 'Sacrificial Heart', 'Zerphi\'s Heart'],
  ['Vial of the Ritual', 'Dance of the Offered', 'Omeyocan'],
  ['Vial of Transcendence', 'Tempered Flesh', 'Transcendent Flesh'],
  ['Vial of Transcendence', 'Tempered Mind', 'Transcendent Mind'],
  ['Vial of Transcendence', 'Tempered Spirit', 'Transcendent Spirit']
]

const CARDS: Array<[string, string]> = [
  ['Chasing Risk', 'Atziri in the Temple of Atzoatl.'],
  ['Duality', 'Architects in the Temple of Atzoatl or in Incursions.'],
  ['Akil\'s Prophecy', 'the time-limited Incursion after killing an Architect.'],
  ['Fateful Meeting', 'the Vaal Flesh Merchant.'],
  ['The Price of Loyalty', 'an Incursion Architect.'],
  ['History', 'the Temple of Atzoatl.'],
  ['The Hive of Knowledge', 'the Temple of Atzoatl.'],
  ['The Seeker', 'the Temple of Atzoatl.'],
  ['The Sacrifice', 'the Temple of Atzoatl.']
]

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

const rows: ContentRow[] = [
  ...VIAL_UPGRADES.map(([vial, base, up]): ContentRow => ({
    id: `vial-${slug(up)}`,
    label: `${base} → ${up}`,
    tier: 'Vial upgrade',
    reward: [{ name: up, qty: 1 }],
    cost: [{ name: base, qty: 1 }, { name: vial, qty: 1 }],
    howTo: `Put ${base} and a ${vial} on the Altar of Corruption (Locus of Corruption room, tier 3, in the Temple of Atzoatl). ${base} and the vial drop in the Temple (vials from the Vaal vessels in rooms); buy whichever you lack. Profit > 0: upgrade and sell ${up}.`
  })),
  ...CARDS.map(([name, from]): ContentRow => ({ id: `card:${name}`, label: name, tier: 'Card', reward: [{ name, qty: 1 }], cost: [], howTo: `Drops from ${from}` }))
]

export const INCURSION_CONTENT: ContentDef = {
  id: 'incursion',
  name: 'Incursion',
  game: 'poe1',
  summary: 'Alva opens Incursions in maps: each one sends you into the past Temple of Atzoatl to upgrade or swap a room. After enough Incursions the Temple opens; its rooms decide the loot, and the Locus of Corruption (tier 3) holds the Altar of Corruption where Vials upgrade Temple uniques.',
  farm: [
    'Spec the Incursion atlas passives and do Alva\'s Incursion in every map.',
    'Build towards Locus of Corruption (tier 3) and Doryani\'s Institute (tier 3): the first upgrades uniques with Vials, the second is the room most buyers want.',
    'Either run the Temple yourself (check the Vial upgrade rows below) or sell the Chronicle of Atzoatl to someone who will; good layouts sell for far more than the cheapest one listed.',
    'Unsure: Temple rooms have changed across recent leagues; check Alva in game for this league\'s rooms.'
  ],
  sources: [
    { label: 'Vial (poewiki)', url: 'https://www.poewiki.net/wiki/Vial' },
    { label: 'Vials (poedb)', url: 'https://poedb.tw/us/Vial' },
    { label: 'Incursion (poewiki)', url: 'https://www.poewiki.net/wiki/Incursion' }
  ],
  updated: '2026-12-04',
  hint: 'Vial rows: upgraded unique minus (base unique + vial), cheapest listed versions. The Temple row is the cheapest Chronicle of Atzoatl on poe.ninja. Click a row for how to get it.',
  rows,
  ninjaRows: [
    { type: 'IncursionTemple', top: 1, tier: 'Temple', howTo: 'The Chronicle of Atzoatl drops when you finish the Temple of Atzoatl\'s Incursions. This is the cheapest listed temple: one with Locus of Corruption or Doryani\'s Institute at tier 3 sells for much more (price check it with Ctrl+D).' }
  ]
}
