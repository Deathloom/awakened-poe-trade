// Deathloom fork (Content value wave 3, 4 Dec 2026): Strongboxes, PoE1. The loot of a
// normal strongbox is random (no poe.ninja price); the money is in the special strongbox
// kinds and the cards only they drop (same list as Advisor → Mechanic drops). PoE2 has
// strongboxes too, but their loot is plain items, so there is no PoE2 list.
import type { ContentDef, ContentRow } from './content-value'

// card, strongbox kind
const CARDS: Array<[string, string]> = [
  ['The Risk', 'Diviner\'s Strongbox'],
  ['The Celestial Stone', 'Jeweller\'s Strongbox'],
  ['Hubris', 'Jeweller\'s Strongbox'],
  ['Divine Justice', 'Armourer\'s Strongbox'],
  ['The Body', 'Armourer\'s Strongbox'],
  ['The Dreamland', 'Cartographer\'s Strongbox'],
  ['The Gemcutter', 'Gemcutter\'s Strongbox'],
  ['The Heroic Shot', 'Arcanist\'s Strongbox'],
  ['The Master Artisan', 'Artisan\'s Strongbox']
]

const rows: ContentRow[] = [
  ...CARDS.map(([name, box]): ContentRow => ({ id: `card:${name}`, label: name, tier: box, reward: [{ name, qty: 1 }], cost: [], howTo: `Drops from a ${box} in maps. Strongbox scarabs / threads and the Ambush passives make more of them.` })),
  {
    id: 'box:divination',
    label: 'Diviner\'s Strongbox',
    tier: 'Strongbox',
    kind: 'card',
    reward: [],
    cost: [],
    rewardNote: 'A stack of random divination cards; good boxes drop a full set of one card. Value depends on the roll.',
    howTo: 'Spawns in maps like any strongbox. Open it (it summons waves of monsters) and check the cards before you sell them in bulk.'
  },
  {
    id: 'box:unique',
    label: 'Unique strongboxes',
    tier: 'Strongbox',
    kind: 'unique',
    reward: [],
    cost: [],
    rewardNote: 'Named strongboxes with a fixed reward kind (e.g. a stack of one currency, a set of maps or gems). Value depends on the box.',
    howTo: 'Rare spawn in maps instead of a normal strongbox; more with strongbox atlas passives.'
  }
]

export const STRONGBOX_CONTENT: ContentDef = {
  id: 'strongbox',
  name: 'Strongboxes',
  game: 'poe1',
  summary: 'Strongboxes spawn in maps and summon monsters when opened. Each kind (Arcanist\'s, Cartographer\'s, Diviner\'s, Jeweller\'s…) drops its own kind of loot; some divination cards only drop from one kind.',
  farm: [
    'Spec the strongbox / Ambush atlas passives and add strongbox scarabs or threads if your league has them.',
    'Use Scouring + Alteration or Chaos on a strongbox to reroll its mods before opening (more quantity, more items).',
    'Open every Diviner\'s, Cartographer\'s and Arcanist\'s box; plain ones are mostly vendor items.',
    'The cards below are the priced part of strongbox loot.'
  ],
  sources: [
    { label: 'Strongbox (poewiki)', url: 'https://www.poewiki.net/wiki/Strongbox' }
  ],
  updated: '2026-12-04',
  hint: 'Only the strongbox cards have a poe.ninja price; the box rows explain what they give. Click a row for how to get it.',
  rows
}
