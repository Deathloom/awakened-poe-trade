// Deathloom fork (Content value wave 2, 3 Dec 2026): Betrayal (PoE1 only; PoE2 has no
// Betrayal). Rated "partial" in the content value plan: safehouse rewards are mostly
// bench crafts and items that poe.ninja doesn't price, so the priced rows are the
// Veiled Chaos Orb and the divination cards that only Syndicate members drop (same
// list as Advisor → Mechanic drops). The two best-known Research bench crafts are
// shown unpriced. Bench details checked against guides up to 3.24, not 3.26+.
// Safehouse and member rewards that are items (rowsFor): the community wiki's drop
// sources, refreshed daily, so they follow league changes.
import type { ContentDef, ContentRow } from './content-value'
import { wikiItemsMatching, type WikiSources } from '../price-check/drop-info/wiki-content'

const MEMBER = 'Immortal Syndicate members (Jun\'s Betrayal encounters in maps).'

const CARDS: Array<[string, string]> = [
  ['The Fool', `any of the ${MEMBER}`],
  ['Prometheus\' Armoury', 'Haku, Warmaster (any division).'],
  ['Keeper\'s Corruption', 'Catarina, Master of Undeath (the Mastermind fight).'],
  ['Broken Truce', 'a Syndicate member (Thane Jorgin).'],
  ['Nook\'s Crown', MEMBER],
  ['The Eye of Terror', MEMBER],
  ['The Finishing Touch', MEMBER]
]

const rows: ContentRow[] = [
  {
    id: 'veiled-chaos',
    label: 'Veiled Chaos Orb',
    tier: 'Currency',
    reward: [{ name: 'Veiled Chaos Orb', qty: 1 }],
    cost: [],
    howTo: 'Drops from Catarina (the Mastermind) and Syndicate members. Since 3.24 it removes a random mod and adds a Veiled one (what Aisling\'s Research bench did): sell it, or use it to craft.'
  },
  ...CARDS.map(([name, from]): ContentRow => ({ id: `card:${name}`, label: name, tier: 'Card', reward: [{ name, qty: 1 }], cost: [], howTo: `Drops from ${from}` })),
  {
    id: 'bench:aisling',
    label: 'Aisling in Research: Veiled mod craft',
    tier: 'Safehouse',
    kind: 'other',
    reward: [],
    cost: [],
    rewardNote: 'Removes a random mod from an item and adds a Veiled mod (unveil it at Jun for a Syndicate-only craft). Value depends on your item.',
    howTo: 'Put Aisling in the Research division and raise her rank, then raid the Research safehouse: her bench is at the end. Not priced; check in game, safehouse rewards changed in 3.26.'
  },
  {
    id: 'bench:vorici',
    label: 'Vorici in Research: white sockets',
    tier: 'Safehouse',
    kind: 'other',
    reward: [],
    cost: [],
    rewardNote: 'Turns sockets on an item white (any colour gem fits). Value depends on your item.',
    howTo: 'Put Vorici in the Research division and raid the Research safehouse. Not priced; check in game, safehouse rewards changed in 3.26.'
  }
]

const SYNDICATE_RE = /Safehouse|Syndicate|Catarina|Mastermind|Betrayal/
export function betrayalWikiRows (wiki: WikiSources | null): ContentRow[] {
  const have = new Set(rows.map(r => r.reward[0]?.name))
  return wikiItemsMatching(wiki, SYNDICATE_RE, { classes: true })
    .filter(w => !have.has(w.name))
    .map(({ name, text, unique }): ContentRow => ({
      id: `wiki:${name}`,
      label: name,
      tier: unique ? 'Unique' : /bench/i.test(text) ? 'Bench' : 'Safehouse',
      reward: [{ name, qty: 1 }],
      cost: [],
      kind: unique ? 'unique' : undefined,
      howTo: `Wiki: ${text}`
    }))
}

export const BETRAYAL_CONTENT: ContentDef = {
  id: 'betrayal',
  name: 'Betrayal',
  game: 'poe1',
  summary: 'Jun brings Immortal Syndicate members into your maps. Beating them earns intelligence and lets you move members between four divisions (Transportation, Fortification, Research, Intervention); raiding a safehouse gives that division\'s rewards, and Catarina is the Mastermind fight at the end.',
  farm: [
    'Spec the Betrayal atlas passives (more Syndicate encounters) and do Jun\'s encounters in every map.',
    'Plan the board: move the members whose Research benches you want (Aisling, Vorici) into Research and rank them up before raiding it.',
    'Raid a safehouse when its intelligence is full; the Mastermind (Catarina) opens after enough safehouses.',
    'Sell Veiled Chaos Orbs and the divination cards below; most of the money is in the bench crafts, which you use on your own items or sell as a service.',
    'Which member gives which item is in the rows below (PoE Wiki, refreshed daily). Unsure: the Aisling and Vorici bench rows are from guides up to 3.24; check Jun\'s board in game.'
  ],
  sources: [
    { label: 'Betrayal (poewiki)', url: 'https://www.poewiki.net/wiki/Betrayal' },
    { label: 'Betrayal changes (maxroll)', url: 'https://maxroll.gg/poe/news/betrayal-changes' }
  ],
  updated: '2026-12-03',
  hint: 'Safehouse rows say which member and division give the item (PoE Wiki); bench-only items have no poe.ninja price. Click a row for how to get it.',
  rows,
  rowsFor: (_items, wiki) => [...rows, ...betrayalWikiRows(wiki)]
}
