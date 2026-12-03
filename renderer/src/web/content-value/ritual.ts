// Deathloom fork (Content value wave 2, 3 Dec 2026): Ritual, PoE1 and PoE2.
// PoE1: every Omen poe.ninja lists (Ritual is where Omens come from), Ritual Splinters →
//   Ritual Vessel, and Ritual Vessel → Blood-filled Vessel (poedb). Tribute and favour
//   themselves have no price, so the list shows what you spend them on.
// PoE2: everything in poe.ninja's Ritual list (Omens and the rest of the tribute shop).
// Rows built from the live lists, so new Omens need no code change.
// Pure logic, unit-tested in tests/content-value.test.mjs.
import type { ContentDef, ContentRow, PriceLookup } from './content-value'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

// every item in poe.ninja's "omens" list (PoE1 Omen, PoE2 Ritual), each name once
function omenItems (items: readonly PriceLookup[]): PriceLookup[] {
  const seen = new Set<string>()
  const out: PriceLookup[] = []
  for (const it of items) {
    if (it.category !== 'omens' || seen.has(it.name)) continue
    seen.add(it.name)
    out.push(it)
  }
  return out
}

const POE1_OMEN_HOW = 'Bought with tribute at a Ritual altar (shown among the rewards after you finish the map\'s altars). Defer it to see it again later, often cheaper. Omens sit in your inventory and work on the next matching action (crafting, death, etc.).'

const POE1_VESSEL_ROWS: ContentRow[] = [
  {
    id: 'vessel-combine',
    label: 'Make a Ritual Vessel',
    tier: 'combine',
    reward: [{ name: 'Ritual Vessel', qty: 1 }],
    cost: [{ name: 'Ritual Splinter', qty: 100 }],
    howTo: 'Combine 100 Ritual Splinters into a Ritual Vessel. Splinters come from Ritual (tribute rewards). Profit > 0: combine; profit < 0: sell the splinters.'
  },
  {
    id: 'vessel-fill',
    label: 'Fill a Ritual Vessel (Blood-filled Vessel)',
    tier: 'use',
    reward: [{ name: 'Blood-filled Vessel', qty: 1 }],
    cost: [{ name: 'Ritual Vessel', qty: 1 }],
    howTo: 'Use a Ritual Vessel on a completed Ritual altar: it stores the monsters killed there and becomes a Blood-filled Vessel. A Blood-filled Vessel in the Map Device (with Ritual Threads on the map) brings those monsters back, with 20% better favour rewards. Fill it on an altar with valuable monsters (e.g. a beast or map boss).'
  }
]

export function ritual1Rows (items: readonly PriceLookup[]): ContentRow[] {
  return [
    ...POE1_VESSEL_ROWS,
    ...omenItems(items).map(it => ({
      id: `omen-${slug(it.name)}`,
      label: it.name,
      reward: [{ name: it.name, qty: 1 }],
      cost: [],
      howTo: POE1_OMEN_HOW
    }))
  ]
}

export const RITUAL_CONTENT_POE1: ContentDef = {
  id: 'ritual',
  name: 'Ritual',
  game: 'poe1',
  summary: 'Ritual altars in a map summon monsters you killed earlier. Finish an altar for tribute; after the last altar, spend tribute on the reward shop. Omens are the valuable rewards; splinters make Ritual Vessels that save an altar\'s monsters for later.',
  farm: [
    'Put Ritual Threads on the map for Ritual altars and take the Ritual atlas passives for more tribute and rerolls.',
    'Do every altar in the map before you spend tribute: the shop opens at the last one.',
    'Look for the Omens at the top of this list; defer the ones you can\'t afford yet, they come back cheaper.',
    'Reroll the shop when tribute is left over and nothing is worth buying.',
    'Check the vessel rows: combine 100 splinters when the Vessel sells for more.'
  ],
  sources: [
    { label: 'Ritual Splinter (poedb)', url: 'https://poedb.tw/us/Ritual_Splinter' },
    { label: 'Ritual Vessel (poedb)', url: 'https://poedb.tw/Ritual_Vessel' },
    { label: 'Blood-filled Vessel (poedb)', url: 'https://poedb.tw/us/Blood-filled_Vessel' }
  ],
  updated: '2026-12-03',
  hint: 'Omen rows come from today\'s poe.ninja list. Tribute itself has no price, so cost is left empty. Click a row for how to get it.',
  rows: POE1_VESSEL_ROWS,
  rowsFor: ritual1Rows
}

const POE2_HOW = 'Bought with tribute at a Ritual altar in a waystone (after you finish the altars). Defer it to see it again later, often cheaper.'

export function ritual2Rows (items: readonly PriceLookup[]): ContentRow[] {
  return omenItems(items).map(it => ({
    id: `ritual-${slug(it.name)}`,
    label: it.name,
    reward: [{ name: it.name, qty: 1 }],
    cost: [],
    howTo: /^Omen of /.test(it.name) ? `${POE2_HOW} Omens change your next matching craft (Exalted, Chaos, Annulment…).` : POE2_HOW
  }))
}

export const RITUAL_CONTENT_POE2: ContentDef = {
  id: 'ritual',
  name: 'Ritual',
  game: 'poe2',
  summary: 'Ritual altars on waystone maps summon waves of monsters; finish them for tribute and spend it on the altar\'s reward shop. Omens are the main prize (they steer crafting); the shop can also hold the fragment for the King in the Mists.',
  farm: [
    'Run waystones with Ritual altars; a Ritual Precursor Tablet on a Watchtower adds them to the maps it covers.',
    'Take the Ritual atlas passives (more tribute, more rerolls, deferred items cost less).',
    'Do every altar in the map, then spend tribute at the last one; defer expensive Omens to buy later.',
    'Sell Omens on the Currency Exchange; the top of this list is what to look for.'
  ],
  sources: [
    { label: 'Ritual (poe2db)', url: 'https://poe2db.tw/us/Ritual' }
  ],
  updated: '2026-12-03',
  hint: 'Rows are everything in poe.ninja\'s Ritual list today. PoE2 data is young: recheck after 11 Dec. Click a row for how to get it.',
  rows: [],
  rowsFor: ritual2Rows
}
