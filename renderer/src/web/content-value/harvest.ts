// Deathloom fork (Content value wave 2, 3 Dec 2026): Harvest (PoE1 only; PoE2 has no
// Harvest). Rows: lifeforce in the bulk amounts crafts use (poe.ninja prices a single
// unit at a fraction of a chaos), the 3.30 divination card gamble (cost in lifeforce),
// and the Horticrafting swaps that turn a fossil, catalyst, Delirium Orb or essence into
// a different random one of its kind (rowsFor: from today's poe.ninja lists, the
// cheapest one in, the average of the others out; GGG publishes no weights, so every
// outcome counts as equally likely, same as the price check's Harvest swap box).
// Lifeforce cost of each craft: the community wiki's Harvest craft list (Cargo table
// harvest_crafting_options, refreshed daily) when it has the craft; otherwise the
// guide figure, still marked unsure.
// Pure logic, unit-tested in tests/content-value.test.mjs.
import { wholeNumber } from '../format/numbers'
import type { ContentDef, ContentRow, ContentItem, PriceLookup } from './content-value'
import { harvestCraft, type HarvestCraft, type WikiSources } from '../price-check/drop-info/wiki-content'

const WILD = 'Wild Crystallised Lifeforce'
const VIVID = 'Vivid Crystallised Lifeforce'
const PRIMAL = 'Primal Crystallised Lifeforce'
const SACRED = 'Sacred Crystallised Lifeforce'

// a wiki craft's cost as lifeforce items (priced by poe.ninja like any other cost)
export function lifeforceCost (c: HarvestCraft): ContentItem[] {
  return ([[WILD, c.w], [VIVID, c.v], [PRIMAL, c.p], [SACRED, c.s]] as const)
    .filter(([, n]) => n && n > 0)
    .map(([name, n]) => ({ name, qty: n! }))
}
const costText = (list: ContentItem[]) => list.map(c => `${wholeNumber(c.qty)} ${c.name.replace(' Crystallised Lifeforce', '')}`).join(', ')

const LIFEFORCE_HOW = 'Harvest encounters in maps (Harvest atlas passives): kill the Sacred Fauna, the lifeforce drops at the end of the encounter. Sell it in bulk on the Currency Exchange.'

const staticRows: ContentRow[] = [
  ...[WILD, VIVID, PRIMAL].map((name): ContentRow => ({
    id: `lf:${name}`,
    label: `1,000 ${name}`,
    tier: 'Lifeforce',
    reward: [{ name, qty: 1000 }],
    cost: [],
    howTo: `${LIFEFORCE_HOW} Shown per 1,000 because one is worth a fraction of a chaos.`
  })),
  {
    id: `lf:${SACRED}`,
    label: SACRED,
    tier: 'Lifeforce',
    reward: [{ name: SACRED, qty: 1 }],
    cost: [],
    howTo: 'The rare lifeforce: drops from Harvest encounters far less often than the other three. Worth picking up and selling on its own.'
  },
  { id: 'card:The Aspirant', label: 'The Aspirant', tier: 'Card', reward: [{ name: 'The Aspirant', qty: 1 }], cost: [], howTo: 'Drops from Oshabi (Harvest boss).' }
]

const CARD_GAMBLE_GUIDE: ContentRow = {
  id: 'craft:card-gamble',
  label: 'Horticraft: random divination card',
  tier: 'Craft',
  kind: 'card',
  reward: [],
  cost: [{ name: WILD, qty: 1000 }, { name: VIVID, qty: 1000 }, { name: PRIMAL, qty: 1000 }],
  rewardNote: 'A random divination card (no fixed reward). Unsure: 3.30 cost per guides, 1,000 each of Wild, Vivid and Primal; check the Horticrafting station in game.',
  howTo: 'Horticrafting station (store crafts from Harvest encounters). Cost is what the lifeforce sells for, so this only pays if your lifeforce is otherwise unsold.'
}

// The wiki's two divination card crafts (when it lists them), else the guide row.
// The 1,000-each craft guides call the card gamble is, by the wiki, a stack gamble.
export function cardCraftRows (wiki: WikiSources | null): ContentRow[] {
  const out: ContentRow[] = []
  const crafts = [
    { id: 'craft:card-gamble', label: 'Horticraft: card stack gamble', re: /^Sacrifice .*Divination Card/i, note: 'Gives back 0 to 2 times the cards you put in (no fixed reward).' },
    { id: 'craft:card-change', label: 'Horticraft: change a card into a random one', re: /^Change a Divination Card/i, note: 'A random other divination card (no fixed reward).' }
  ]
  for (const c of crafts) {
    const h = harvestCraft(wiki, c.re)
    const cost = h ? lifeforceCost(h) : []
    if (!h || !cost.length) continue
    out.push({
      ...CARD_GAMBLE_GUIDE,
      id: c.id,
      label: c.label,
      cost,
      rewardNote: `${c.note} Wiki: "${h.e}" costs ${costText(cost)}.`
    })
  }
  return out.length ? out : [CARD_GAMBLE_GUIDE]
}

const SWAPS: Array<{ id: string, label: string, category: string, re: RegExp, craft: RegExp }> = [
  { id: 'fossil', label: 'Fossil', category: 'fossils', re: / Fossil$/, craft: /Fossil/i },
  { id: 'catalyst', label: 'Catalyst', category: 'currency', re: /^(?!Tainted ).* Catalyst$/, craft: /Catalyst/i },
  { id: 'delirium', label: 'Delirium Orb', category: 'delirium-orbs', re: / Delirium Orb$/, craft: /Delirium Orb/i },
  { id: 'deafening', label: 'Deafening essence', category: 'essences', re: /^Deafening Essence of /, craft: /Deafening Essence|Essence/i },
  { id: 'shrieking', label: 'Shrieking essence', category: 'essences', re: /^Shrieking Essence of /, craft: /Shrieking Essence|Essence/i }
]

// one row per swap group: the cheapest item in, a random other one out (average)
export function harvestSwapRows (items: readonly PriceLookup[], wiki: WikiSources | null = null): ContentRow[] {
  const rows: ContentRow[] = []
  for (const s of SWAPS) {
    const best = new Map<string, number>()
    for (const it of items) {
      if (it.ns !== 'ITEM' || it.category !== s.category || !s.re.test(it.name) || !(it.chaos > 0)) continue
      best.set(it.name, Math.min(best.get(it.name) ?? Infinity, it.chaos))
    }
    if (best.size < 3) continue
    const sorted = [...best].sort((a, b) => b[1] - a[1])
    const cheapest = sorted[sorted.length - 1][0]
    const others = sorted.slice(0, -1)
    // each other kind an equal share, most valuable first (the row links to it)
    const reward: ContentItem[] = others.map(([name]) => ({ name, qty: 1 / others.length }))
    // the wiki's swap craft for this kind: its lifeforce is counted in the cost
    const craft = wiki?.content?.harvest?.find(h => s.craft.test(h.e) && /different|another/i.test(h.e))
    const lf = craft ? lifeforceCost(craft) : []
    rows.push({
      id: `swap:${s.id}`,
      label: `Swap ${cheapest} → random ${s.label}`,
      tier: 'Swap',
      reward,
      cost: [{ name: cheapest, qty: 1 }, ...lf],
      costNote: lf.length
        ? `1 ${cheapest} plus ${costText(lf)} lifeforce (wiki: "${craft!.e}"). The outcome is random: value is the average of the ${others.length} others`
        : `1 ${cheapest} plus the lifeforce the craft costs (not counted). The outcome is random: value is the average of the ${others.length} others`,
      howTo: `Horticrafting station: change a ${s.label} into a different random one. Best on the cheapest (${cheapest}); best outcome ${others[0][0]}. Price checking one you hold shows the same math for it.`
    })
  }
  return rows
}

export const HARVEST_CONTENT: ContentDef = {
  id: 'harvest',
  name: 'Harvest',
  game: 'poe1',
  summary: 'Harvest encounters in maps: kill the Sacred Fauna for Crystallised Lifeforce (Wild, Vivid, Primal and the rare Sacred). Most of the money is selling lifeforce in bulk; the Horticrafting station spends it on crafts and swaps.',
  farm: [
    'Spec the Harvest atlas passives (the Arboriculture nodes pick which lifeforce colour you get more of).',
    'Do every Harvest encounter; lifeforce drops at the end around the tree.',
    'Sell lifeforce in bulk on the Currency Exchange: check the Lifeforce rows for which colour sells best today and lean your atlas towards it.',
    'Swaps: changing your cheapest fossil, catalyst, Delirium Orb or essence into a random other one pays when its Swap row is green (lifeforce cost not counted).',
    'Craft costs come from the PoE Wiki\'s Harvest craft list (refreshed daily) where it has the craft, and are then counted in the cost. Unsure where a row says so: check the station in game.'
  ],
  sources: [
    { label: 'Harvest farming 3.30 (mmoso)', url: 'https://www.mmoso.com/news/poe-harvest-lifeforce-farming-guide' },
    { label: 'Harvest crafts (PoE Wiki)', url: 'https://www.poewiki.net/wiki/List_of_Harvest_crafts' }
  ],
  updated: '2026-12-03',
  hint: 'Lifeforce rows are per 1,000. Swap rows are built from today\'s poe.ninja lists: the cheapest in, the average of the rest out (≤; lifeforce counted when the wiki lists the craft). Click a row for how to get it.',
  rows: [],
  rowsFor: (items, wiki) => [...staticRows.slice(0, 4), ...cardCraftRows(wiki), ...staticRows.slice(4), ...harvestSwapRows(items, wiki)]
}
