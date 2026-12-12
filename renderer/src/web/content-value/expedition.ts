// Deathloom fork (Content value wave 2, 3 Dec 2026): Expedition, PoE1 and PoE2.
// PoE1: the four factions' artifacts (Lesser → Exceptional), the vendor-refresh currencies,
// Logbooks and the Expedition uniques. Which vendor takes which artifact / refresh
// currency: Maxroll Expedition league + logbook guides. Uniques and divination cards, and
// which boss drops them: the community wiki's drop sources (rowsFor, refreshed daily).
// PoE2: the artifacts, Exotic Coinage and Logbooks (Maxroll PoE2 Expedition guide).
// Anything else poe.ninja lists for Expedition is added from its whole list.
// Pure data, checked in tests/content-value.test.mjs.
import type { ContentDef, ContentRow } from './content-value'
import { wikiItemsMatching, type WikiSources } from '../price-check/drop-info/wiki-content'

const MAXROLL_LEAGUE = 'https://maxroll.gg/poe/leagues/expedition-league-guide'
const MAXROLL_LOGBOOK = 'https://maxroll.gg/poe/currency/logbook-farming-guide'
const WIKI_EXPEDITION = 'https://www.poewiki.net/wiki/Expedition'
const WIKI_EXPEDITION_POE2 = 'https://www.poe2wiki.net/wiki/Expedition'
const MAXROLL_POE2 = 'https://maxroll.gg/poe2/resources/expedition'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')

interface Faction { artifact: string, vendor: string, refresh: string, offers: string }
const FACTIONS: Faction[] = [
  { artifact: 'Black Scythe', vendor: 'Tujen', refresh: 'Exotic Coinage', offers: 'haggle for currency, gems, jewels and maps' },
  { artifact: 'Order', vendor: 'Rog', refresh: 'Scrap Metal', offers: 'rare gear and crafting it' },
  { artifact: 'Broken Circle', vendor: 'Gwennen', refresh: 'Astragali', offers: 'gamble unidentified bases (can be uniques)' },
  { artifact: 'Sun', vendor: 'Dannig', refresh: 'Burial Medallion', offers: 'artifacts of the other factions and Logbooks' }
]
const TIERS = ['Lesser', 'Greater', 'Grand', 'Exceptional'] as const

const artifactRow = (f: Faction, tier: typeof TIERS[number]): ContentRow => {
  const name = `${tier} ${f.artifact} Artifact`
  return {
    id: `art-${slug(name)}`,
    label: name,
    tier: f.vendor,
    reward: [{ name, qty: 1 }],
    cost: [],
    kind: 'currency',
    howTo: `Drops from Expedition remnants, chests and Runic monsters (higher tiers from higher area levels and Logbooks). Spent at ${f.vendor} (${f.offers}). Sell on trade if you don't use ${f.vendor}.`
  }
}

const refreshRow = (f: Faction): ContentRow => ({
  id: `refresh-${slug(f.refresh)}`,
  label: f.refresh,
  tier: `${f.vendor} reroll`,
  reward: [{ name: f.refresh, qty: 1 }],
  cost: [],
  kind: 'currency',
  howTo: `Rerolls ${f.vendor}'s stock. Drops from Expedition chests and Logbook bosses. ${f.vendor === 'Tujen' ? 'The one most players want: sell spares in bulk.' : 'Sell spares on trade.'}`
})

// Uniques and cards whose wiki drop source is Expedition (encounters, Runic monsters,
// Logbooks, the four bosses and Olroth). Empty until the wiki data has loaded.
const EXPEDITION_RE = /Expedition|Logbook|Runic|Olroth|Medved|Vorana|Uhtred/
export function expeditionWikiRows (wiki: WikiSources | null): ContentRow[] {
  return wikiItemsMatching(wiki, EXPEDITION_RE, { classes: ['DivinationCard'] }).map(({ name, text, unique }): ContentRow => ({
    id: `${unique ? 'uniq' : 'card'}-${slug(name)}`,
    label: name,
    tier: unique ? 'Expedition unique' : 'Card',
    reward: [{ name, qty: 1 }],
    cost: [],
    kind: unique ? 'unique' : 'card',
    howTo: `Wiki: ${text}`
  }))
}

export const EXPEDITION_CONTENT_POE1: ContentDef = {
  id: 'expedition',
  name: 'Expedition',
  game: 'poe1',
  summary: 'Expedition encounters on a map: place explosives to dig up remnants (monster mods that also raise rewards), chests and Runic monsters. They drop the four factions\' artifacts, vendor-reroll currency and Logbooks. Artifacts are spent at the four Expedition vendors (Tujen, Rog, Gwennen, Dannig); Logbooks open a whole Expedition area with a faction boss.',
  farm: [
    'Take the Expedition atlas passives (and an Expedition scarab / thread where the league has them) so encounters show up in your maps.',
    'Blow up Runic monster markers first, then remnants with good reward mods, then chests; pick remnant mods your build can handle.',
    'Run Logbooks at Dannig (item level 83+ is best). Maxroll: Tujen and Dannig logbooks make the most currency; aim for 65%+ item quantity on the logbook.',
    'Tujen is the money vendor: haggle with Black Scythe artifacts for Divine Orbs, Stacked Decks and other currency, reroll with Exotic Coinage.',
    'Sell what you don\'t use: artifacts of vendors you skip and spare reroll currency sell in bulk. Logbooks sell on trade.'
  ],
  sources: [
    { label: 'Expedition league guide (Maxroll)', url: MAXROLL_LEAGUE },
    { label: 'Logbook farming guide (Maxroll)', url: MAXROLL_LOGBOOK },
    { label: 'Expedition (PoE Wiki)', url: WIKI_EXPEDITION }
  ],
  updated: '2026-12-03',
  hint: 'Each artifact row names the vendor that takes it; unique and card rows say which boss or encounter drops them (PoE Wiki). Click a row for how to get it, or a column name to sort.',
  rows: [
    {
      id: 'logbook',
      label: 'Expedition Logbook',
      tier: 'Logbook',
      reward: [{ name: 'Expedition Logbook', qty: 1 }],
      cost: [],
      kind: 'map',
      howTo: 'Drops from Expedition monsters and chests (Dannig sometimes sells one). Craft it like a map and open it at Dannig in your hideout; the boss (Medved, Vorana, Uhtred or Olroth by faction) drops uniques, reroll currency and lots of artifacts. Price varies by faction and item level: check trade.'
    },
    ...FACTIONS.map(refreshRow),
    ...FACTIONS.flatMap(f => TIERS.map(t => artifactRow(f, t)))
  ],
  rowsFor: (_items, wiki) => [...EXPEDITION_CONTENT_POE1.rows, ...expeditionWikiRows(wiki)],
  ninjaRows: [
    { type: 'Artifact', top: 30, tier: 'Expedition', howTo: 'Expedition item listed on poe.ninja (Artifact list): drops from Expedition encounters and Logbooks.' }
  ]
}

const POE2_ARTIFACTS = ['Black Scythe', 'Order', 'Broken Circle', 'Sun']

export const EXPEDITION_CONTENT_POE2: ContentDef = {
  id: 'expedition',
  name: 'Expedition',
  game: 'poe2',
  summary: 'Expedition encounters on Waystone maps: place explosives to dig up remnants, chests and monsters. They drop the four artifacts, Exotic Coinage and Logbooks. Artifacts are spent at the Expedition vendors (Rog crafts armour, Gwennen weapons, Tujen jewellery); Logbooks open a whole Expedition area, with Olroth as the pinnacle boss in area level 79+.',
  farm: [
    'Take the Expedition atlas passives (Disturbed Rest, Detailed Records, Extreme Archaeology…) and use Expedition Precursor Tablets on your Waystones.',
    'Blow up markers and chests first; remnants with item quantity / rarity mods raise the rewards.',
    'Run Logbooks at Dannig, or sell them: check the Logbook row against what the artifacts from a run are worth.',
    'Exotic Coinage rerolls a vendor\'s offers; Dannig turns Sun Artifacts into the other artifacts.',
    'Sell artifacts you don\'t spend on the Currency Exchange.'
  ],
  sources: [
    { label: 'Expedition (Maxroll, PoE2)', url: MAXROLL_POE2 },
    { label: 'Expedition (PoE2 Wiki)', url: WIKI_EXPEDITION_POE2 }
  ],
  updated: '2026-12-03',
  rows: [
    {
      id: 'logbook',
      label: 'Expedition Logbook',
      tier: 'Logbook',
      reward: [{ name: 'Expedition Logbook', qty: 1 }],
      cost: [],
      kind: 'map',
      howTo: 'Drops from Expedition encounters. Open it at Dannig ("Show Expedition Map") or sell it. Area level 79+ Logbooks can hold Olroth, the pinnacle boss.'
    },
    {
      id: 'coinage',
      label: 'Exotic Coinage',
      tier: 'reroll',
      reward: [{ name: 'Exotic Coinage', qty: 1 }],
      cost: [],
      kind: 'currency',
      howTo: 'Drops from Expedition encounters. Rerolls an Expedition vendor\'s offers; sell spares on the Currency Exchange.'
    },
    ...POE2_ARTIFACTS.map((a): ContentRow => ({
      id: `art-${slug(a)}`,
      label: `${a} Artifact`,
      tier: 'artifact',
      reward: [{ name: `${a} Artifact`, qty: 1 }],
      cost: [],
      kind: 'currency',
      howTo: a === 'Sun'
        ? 'Drops from Expedition encounters. Dannig converts Sun Artifacts into the other artifacts; sell spares on the Currency Exchange.'
        : 'Drops from Expedition encounters. Spent at the Expedition vendors (Rog, Gwennen, Tujen) for their crafts; sell spares on the Currency Exchange.'
    }))
  ],
  rowsFor: (_items, wiki) => [...EXPEDITION_CONTENT_POE2.rows, ...expeditionWikiRows(wiki)],
  ninjaRows: [
    { type: 'Expedition', top: 20, tier: 'Expedition', howTo: 'Expedition item listed on poe.ninja: drops from Expedition encounters and Logbooks.' }
  ]
}
