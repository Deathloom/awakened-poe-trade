// Deathloom fork (Content value wave 3, 4 Dec 2026): Abyss, PoE1 and PoE2.
// PoE1: the Abyss-only uniques and cards (same list as Advisor → Mechanic drops); Abyss
// jewels are rares with no poe.ninja price. PoE2: today's Abyssal bones list from
// poe.ninja plus the Abyss omens (0.3 Rise of the Abyssal; flagged unsure until checked
// in the 11 Dec league). Pure data, checked in tests/content-value.test.mjs.
import type { ContentDef, ContentRow } from './content-value'

const MONSTERS = 'Abyss monsters (follow the crack to its end), Abyssal Troves and Abyssal Depths.'
const LICH = 'the Abyss lich at the end of Abyssal Depths or a Stygian Spire.'

const UNIQUES: Array<[string, string]> = [
  ['Darkness Enthroned', 'Abyssal Troves and Abyss monsters.'],
  ['Bubonic Trail', MONSTERS],
  ['Tecrod\'s Gaze', MONSTERS],
  ['Ulaman\'s Gaze', MONSTERS],
  ['Hale Negator', MONSTERS],
  ['Command of the Pit', MONSTERS],
  ['Lightpoacher', LICH],
  ['Shroud of the Lightless', LICH]
]

const CARDS: Array<[string, string]> = [
  ['Alone in the Darkness', 'an Abyssal Trove or a Stygian Spire.'],
  ['Misery in Darkness', 'Abyss encounters.']
]

const rows: ContentRow[] = [
  ...UNIQUES.map(([name, from]): ContentRow => ({ id: `unique:${name}`, label: name, tier: 'Abyss unique', reward: [{ name, qty: 1 }], cost: [], howTo: `Drops from ${from}` })),
  ...CARDS.map(([name, from]): ContentRow => ({ id: `card:${name}`, label: name, tier: 'Card', reward: [{ name, qty: 1 }], cost: [], howTo: `Drops from ${from}` })),
  {
    id: 'abyss-jewel',
    label: 'Rare Abyss jewels',
    tier: 'Rare',
    kind: 'jewel',
    reward: [],
    cost: [],
    rewardNote: 'Rare Abyss jewels (Ghastly / Hypnotic / Murderous / Searching Eye) sell well with life + two damage mods; price each one (Ctrl+D).',
    howTo: `Drops from ${MONSTERS}`
  }
]

export const ABYSS_CONTENT_POE1: ContentDef = {
  id: 'abyss',
  name: 'Abyss',
  game: 'poe1',
  summary: 'An Abyss crack opens in the map. Follow it and kill what climbs out of each pit; the end drops an Abyssal Trove and can open Abyssal Depths (a side area with a lich boss) or a Stygian Spire.',
  farm: [
    'Spec the Abyss atlas passives (more pits, more Depths) and add an Abyss Thread or scarab if your league has them.',
    'Keep moving along the crack: pits close if you fall behind, and the Trove is at the end.',
    'Take every Abyssal Depths: the lich drops Lightpoacher and Shroud of the Lightless, and the Depths have extra Troves.',
    'Pick up rare Abyss jewels and price them; the uniques below are what the content is worth on poe.ninja today.'
  ],
  sources: [
    { label: 'Abyss (poewiki)', url: 'https://www.poewiki.net/wiki/Abyss' }
  ],
  updated: '2026-12-04',
  hint: 'Unique rows are the cheapest listed version (6-links or corrupted ones sell for more). Rare Abyss jewels have no poe.ninja price. Click a row for how to get it.',
  rows
}

// PoE2 0.3 Abyss omens (on poe.ninja's Ritual / omens list). Unsure: checked against
// 0.3 guides, not yet against the 11 Dec league.
const POE2_OMENS: Array<[string, string]> = [
  ['Omen of Light', 'with an Abyssal bone: the Desecrated modifier is revealed as a Mark of the Abyssal Lord.'],
  ['Omen of Abyssal Echoes', 'at the Well of Souls: reroll the revealed choices once.'],
  ['Omen of Sinistral Necromancy', 'with an Abyssal bone: the Desecrated modifier is a prefix.'],
  ['Omen of Dextral Necromancy', 'with an Abyssal bone: the Desecrated modifier is a suffix.']
]

export const ABYSS_CONTENT_POE2: ContentDef = {
  id: 'abyss',
  name: 'Abyss',
  game: 'poe2',
  summary: 'Abyss cracks open on Waystone maps. Kill what climbs out for Abyssal bones: put a bone on a rare item to add an unrevealed Desecrated modifier, then reveal it at the Well of Souls. Abyssal Depths hold more bones and the Abyss omens.',
  farm: [
    'Spec the Abyss atlas passives and use Abyss Precursor Tablets on your Towers.',
    'Follow each crack to the end and take the Abyssal Depths when they open.',
    'Sell bones on the Currency Exchange: the top of this list (Ancient bones, Preserved ones for high item levels) is where the money is.',
    'Atlas passive Armaments of Evil (since PoE2 1.0.1) lets you pick what Tier 5 rares from Abyssal monsters get: 1 Desecrated modifier, a 10% chance of 2, or maximum sockets. Pick 2 mods for crafting bases you will sell, max sockets for gear you will rune up yourself.',
    'Unsure: the omen rows are from 0.3 (Rise of the Abyssal); check them again after the 11 Dec league start.'
  ],
  sources: [
    { label: 'Abyss (poe2wiki)', url: 'https://www.poe2wiki.net/wiki/Abyss' },
    { label: 'Abyss (poe2db)', url: 'https://poe2db.tw/Abyss' }
  ],
  updated: '2026-12-04',
  hint: 'Bones are today\'s poe.ninja Abyssal bones list. Omen rows are unsure (0.3 data). Click a row for how to get it.',
  rows: POE2_OMENS.map(([name, use]): ContentRow => ({ id: `omen:${name}`, label: name, tier: 'Omen', reward: [{ name, qty: 1 }], cost: [], howTo: `Abyss omen (Abyssal Depths and Abyss rewards). Use it ${use} Unsure: 0.3 data.` })),
  ninjaRows: [
    { type: 'Abyss', top: 15, tier: 'Bone', howTo: 'Drops from Abyss monsters and Abyssal Depths. Use it on a rare item for a Desecrated modifier (reveal it at the Well of Souls), or sell it on the Currency Exchange.' }
  ]
}
