// Deathloom fork (Content value wave 2, 3 Dec 2026): Bestiary (PoE1 only; PoE2 has no
// Bestiary). Rows: the most valuable captured beasts on poe.ninja today (straight from its
// Beast list, so no beast names to keep up to date), the two beastcrafts most players buy
// beasts for, and the cards Spirit Beasts drop.
import type { ContentDef, ContentRow } from './content-value'

const SPIRIT = 'Spirit Beasts (red beasts with a ghost aura) while Einhar\'s Bestiary encounter is on the map.'

const recipeRows: ContentRow[] = [
  {
    id: 'craft:imprint',
    label: 'Beastcraft: imprint a magic item',
    tier: 'Beastcraft',
    kind: 'beast',
    reward: [],
    cost: [{ name: 'Craicic Chimeral', qty: 1 }],
    rewardNote: 'An Imprint of a magic item: roll it with Alterations, then restore the imprint if the roll misses (no poe.ninja price).',
    howTo: 'Bestiary crafting at the Menagerie with a Craicic Chimeral. Buy the beast on trade if you don\'t have one; cost is its poe.ninja price.'
  },
  {
    id: 'craft:split',
    label: 'Beastcraft: split an item',
    tier: 'Beastcraft',
    kind: 'beast',
    reward: [],
    cost: [{ name: 'Fenumal Plagued Arachnid', qty: 1 }],
    rewardNote: 'Splits a non-unique, non-corrupted item into two copies, each keeping some of the mods (no poe.ninja price).',
    howTo: 'Bestiary crafting at the Menagerie with a Fenumal Plagued Arachnid. Cost is the beast\'s poe.ninja price.'
  }
]

const cardRows: ContentRow[] = [
  { id: 'card:Hunter\'s Reward', label: 'Hunter\'s Reward', tier: 'Card', reward: [{ name: 'Hunter\'s Reward', qty: 1 }], cost: [], howTo: SPIRIT },
  { id: 'card:Silence and Frost', label: 'Silence and Frost', tier: 'Card', reward: [{ name: 'Silence and Frost', qty: 1 }], cost: [], howTo: SPIRIT }
]

export const BESTIARY_CONTENT: ContentDef = {
  id: 'bestiary',
  name: 'Bestiary',
  game: 'poe1',
  summary: 'Einhar shows up in maps with red beasts to capture. Captured beasts sit in your Menagerie: sell the valuable ones on trade (listed as beasts), or use them for beastcrafts.',
  farm: [
    'Spec the Bestiary atlas passives (more beasts, more red beasts) and add any Bestiary Thread or scarab your league has.',
    'Bring a build that can kill red beasts without nets breaking: they are slow to capture if you kill too fast.',
    'Check the Beast rows below before you leave the Menagerie: a handful of beasts (the ones used for popular beastcrafts) are worth far more than the rest.',
    'Sell beasts on trade from your Menagerie (right click a beast → itemise it with a Bestiary Orb, then list it), or bulk them to buyers.'
  ],
  sources: [
    { label: 'Bestiary (poewiki)', url: 'https://www.poewiki.net/wiki/Bestiary' },
    { label: 'Beasts (poe.ninja)', url: 'https://poe.ninja/poe1/economy/beasts' }
  ],
  updated: '2026-12-03',
  hint: 'Beasts: the 20 most valuable on poe.ninja today. Beastcraft rows show the beast\'s price only (the result has no price). Click a row for how to get it.',
  rows: [...recipeRows, ...cardRows],
  ninjaRows: [
    { type: 'Beast', top: 20, tier: 'Beast', howTo: 'Capture it with Einhar in maps (red beasts, Bestiary atlas passives), then itemise it from your Menagerie with a Bestiary Orb and sell it.' }
  ]
}
