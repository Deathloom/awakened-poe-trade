// Deathloom fork (Strategy advisor, 3 Dec 2026): the curated farming strategy table,
// one list per game, hand-written from public guides (sources per row). Re-check once
// per league: Threads, nodes and drop rates change. Item names are the poe.ninja /
// exchange names so setup and drops are priced live; `divPerMap` is loot a guide only
// gives as a total (valued at today's divine price). `basis`: 'source' = the numbers
// come from the linked guide; 'guess' = our own rough estimate, no guide gave numbers.
// The player's own runs replace these numbers after 10 maps (strategy-advisor.ts).
import type { Game } from '@ipc/game'

export interface StrategyItem { name: string, qty: number }

// Deathloom fork (atlas trees, 3 Dec 2026): a community atlas tree for the strategy,
// shown as a link only (we never copy or embed the tree). Order: the site's own
// recommended / most-liked pick first (poeatlasplanner.com shows likes on few trees),
// then guide pages. `likes` only when the site shows a number.
// `by` = the tree's author, `site` = where it's hosted (both shown: their credit).
export interface TreeLink { label: string, by: string, site: string, url: string, likes?: number }

export interface StrategyDef {
  id: string
  name: string
  mechanic: string
  // 1 = alch and go, 5 = lots of prep, attention and selling
  effort: 1 | 2 | 3 | 4 | 5
  // what the build must handle: any, a mid budget mapper, a strong one
  build: 'any' | 'mid' | 'strong'
  mapsPerHour: number
  // put in every map
  perMap: StrategyItem[]
  // one-off buy before the first map
  startup: StrategyItem[]
  // drops per map, priced one by one
  drops: StrategyItem[]
  // loot a guide only gives as a total, in divines per map
  divPerMap?: number
  // setup with no poe.ninja price (PoE2 rare tablets), in divines per map: the
  // tablet price ÷ its uses, as the guide gives it
  costDivPerMap?: number
  // what the setup in costDivPerMap is, shown next to "Per map"
  costNote?: string
  loot: string
  atlas: string
  prep: string[]
  sources: string[]
  basis: 'source' | 'guess'
  // ready-made atlas tree: content ids for that game's tree generator (PoE1:
  // atlas/atlas-generator.ts CONTENTS); built from GGG's own atlas data only
  atlasTree?: { contents: string[] }
  // community trees, best known first (1–3)
  trees?: TreeLink[]
}

export interface StrategyTable {
  league: string
  updated: string
  // the whole table may be out of date (shown as an "unsure" note in the advisor)
  unsure?: string
  strategies: StrategyDef[]
}

const POEATLAS = 'https://poeatlasplanner.com/guides/best-atlas-tree'
const AOEAH = 'https://www.aoeah.com/news/4918--poe-330-best-atlas-tree-thread--map-farming-strats-covens-of-umbra'

const POE1: StrategyTable = {
  league: '3.30 Covens of Umbra',
  updated: '2026-12-03',
  strategies: [
    {
      id: 'essence',
      name: 'Essence alch-and-go',
      mechanic: 'Essence',
      effort: 1,
      build: 'mid',
      mapsPerHour: 16,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }],
      startup: [{ name: 'Orb of Scouring', qty: 50 }, { name: 'Vaal Orb', qty: 200 }],
      drops: [],
      divPerMap: 0.675,
      loot: 'Essences (Contempt, Scorn, Rage, Loathing sell best), corrupt the good ones',
      atlas: 'Essence nodes + Acceleration Shrines; T16 City Square',
      prep: ['Alch the map, no rerolling', 'Kill essence monsters first, Vaal the essence ones worth it', 'Sell essences in bulk'],
      sources: [AOEAH, POEATLAS],
      basis: 'source',
      atlasTree: { contents: ['essence', 'shrine'] },
      trees: [
        { label: 'Essence & Shrines', by: 'FGKorbyn21', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/trees/fgkorbyn21-essence-shrines' },
        { label: 'Blight & Essence', by: 'Sanavixx', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/guides/best-atlas-tree#blight-essence' }
      ]
    },
    {
      id: 'harvest',
      name: 'T16 Harvest (Tangled Roots)',
      mechanic: 'Harvest',
      effort: 2,
      build: 'mid',
      mapsPerHour: 12,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }, { name: 'Orb of Scouring', qty: 1 }],
      startup: [],
      drops: [],
      divPerMap: 2,
      loot: 'Crystallised Lifeforce (70–80 % of the profit), Harvest crafts',
      atlas: 'Harvest / Tangled Roots nodes; T16 Sacred Flora',
      prep: ['Alch, scour bad rolls (regex)', 'Do every Tangled Roots plot', 'Sell Lifeforce in bulk'],
      sources: [AOEAH, POEATLAS],
      basis: 'source',
      atlasTree: { contents: ['harvest'] },
      trees: [
        { label: 'Harvest', by: 'bLut', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/trees/blut-harvest-137' },
        { label: 'Harvest & Anomalies', by: 'bLut', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/guides/best-atlas-tree#blut-harvest-anomalies-150' },
        { label: 'Harvest strategy', by: 'Maxroll', site: 'maxroll.gg', url: 'https://maxroll.gg/poe/currency/harvest-strategy' }
      ]
    },
    {
      id: 'ultimatum',
      name: 'Ultimatum Inscriptions',
      mechanic: 'Ultimatum',
      effort: 3,
      build: 'strong',
      mapsPerHour: 10,
      perMap: [{ name: 'Ultimatum Thread', qty: 4 }, { name: 'Orb of Alchemy', qty: 1 }, { name: 'Chaos Orb', qty: 2 }],
      startup: [],
      drops: [],
      divPerMap: 2.5,
      loot: 'Inscribed Ultimatums (Mageblood, Headhunter…), Catalysts, currency rewards',
      atlas: "Trialmaster's Boon, Controlled Chaos; Ultimatum Threads 2+2 up to 6+2",
      prep: ['Survive 10 rounds: needs a tanky build', 'Take currency rewards; Ruinous Wager halves damage, 7 Ruin fails'],
      sources: [AOEAH, POEATLAS],
      basis: 'source',
      atlasTree: { contents: ['ultimatum'] },
      trees: [
        { label: 'Ultimatum · Survive', by: 'POEGuy', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/community/poeguy-ultimatum-121' },
        { label: 'Ultimatum strategy', by: 'Maxroll', site: 'maxroll.gg', url: 'https://maxroll.gg/poe/currency/ultimatum-currency-strategy' }
      ]
    },
    {
      id: 'decks',
      name: 'Delirium Stacked Decks',
      mechanic: 'Delirium',
      effort: 3,
      build: 'strong',
      mapsPerHour: 10,
      perMap: [{ name: "Diviner's Delirium Orb", qty: 5 }, { name: 'Abyss Thread', qty: 1 }, { name: 'Ritual Thread', qty: 1 }, { name: 'Orb of Alchemy', qty: 1 }, { name: 'Exalted Orb', qty: 1 }],
      startup: [],
      drops: [{ name: 'Stacked Deck', qty: 60 }],
      loot: 'Stacked Decks (60–72 per map), Mirage',
      atlas: 'Outside Entities, Covetous Shrine, Malignant Modifiers; T16 Strand',
      prep: ['Alch, 5 Diviner\'s Delirium Orbs, exalt to 6 mods', 'One Abyss + one Ritual Thread', 'Sell decks in bulk or open them'],
      sources: [POEATLAS],
      basis: 'source',
      atlasTree: { contents: ['delirium', 'abyss', 'ritual'] },
      trees: [
        { label: '100% Delirium Stacked Decks', by: 'rhino9192', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/guides/best-atlas-tree#rhino9192-stacked-decks' }
      ]
    },
    {
      id: 'blight',
      name: 'Blight + Nightmare maps',
      mechanic: 'Blight',
      effort: 3,
      build: 'mid',
      mapsPerHour: 6.5,
      perMap: [{ name: 'Blight Thread', qty: 4 }, { name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [{ name: 'Golden Oil', qty: 0.2 }, { name: 'Silver Oil', qty: 1 }, { name: 'Chaos Orb', qty: 10 }],
      loot: 'Oils (Golden, Silver), Blighted maps, Nightmare maps, currency from pumps',
      atlas: 'Blight nodes; T16 Waste Pool',
      prep: ['Towers on every lane', 'Run your Blighted maps or sell them'],
      sources: [AOEAH],
      basis: 'guess',
      atlasTree: { contents: ['blight'] },
      trees: [
        { label: 'Blight & Essence', by: 'Sanavixx', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/trees/sanavixx-blight-essence' },
        { label: '10-Thread Blight', by: 'Path of Chigurh', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/guides/best-atlas-tree#chigurh-blight' },
        { label: 'Blight & Sacred Flora', by: 'Maxroll', site: 'maxroll.gg', url: 'https://maxroll.gg/poe/currency/easy-blight-and-sacred-flora-harvest-farming-strategy' }
      ]
    },
    {
      id: 'simulacrum',
      name: 'Simulacrum splinters',
      mechanic: 'Delirium',
      effort: 3,
      build: 'strong',
      mapsPerHour: 10,
      perMap: [{ name: 'Breach Thread', qty: 2 }, { name: 'Legion Thread', qty: 2 }, { name: 'Abyss Thread', qty: 2 }, { name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [{ name: 'Simulacrum Splinter', qty: 20 }],
      loot: 'Simulacrum Splinters, Breach and Legion loot',
      atlas: 'Delirious maps with Abyss, Breach, Legion; Divide and Conquer',
      prep: ['Delirium + Breach/Legion Threads', 'Sell splinters in bulk or run Simulacrum'],
      sources: [POEATLAS],
      basis: 'guess',
      atlasTree: { contents: ['delirium', 'breach', 'legion', 'abyss'] },
      trees: [
        { label: 'Delirium Simulacrum Splinters', by: 'HurricaneGaming94', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/trees/delirium-simulacrum-splinters' }
      ]
    },
    {
      id: 'legion',
      name: 'Legion splinters',
      mechanic: 'Legion',
      effort: 2,
      build: 'mid',
      mapsPerHour: 12,
      perMap: [{ name: 'Legion Thread', qty: 6 }, { name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [
        { name: 'Timeless Karui Splinter', qty: 3 },
        { name: 'Timeless Maraketh Splinter', qty: 3 },
        { name: 'Timeless Eternal Empire Splinter', qty: 3 },
        { name: 'Timeless Templar Splinter', qty: 3 },
        { name: 'Timeless Vaal Splinter', qty: 3 }
      ],
      loot: 'Timeless splinters, Legion chests, Maraketh loot',
      atlas: 'Legion nodes; Legion Threads 6',
      prep: ['Open every general and chest', 'Sell splinters in bulk'],
      sources: [POEATLAS],
      basis: 'guess',
      atlasTree: { contents: ['legion'] },
      trees: [
        { label: 'Legion', by: 'Kassadus', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/trees/kassadus-legion-144' },
        { label: 'Legion + Shrines', by: 'Fubgun', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/guides/best-atlas-tree#shrines-legion' },
        { label: '10 Thread Legion', by: 'Maxroll', site: 'maxroll.gg', url: 'https://maxroll.gg/poe/currency/endgame-strategies/10-thread-legion-farming' }
      ]
    },
    {
      id: 'temple',
      name: 'Temple flipping (Incursion)',
      mechanic: 'Incursion',
      effort: 2,
      build: 'any',
      mapsPerHour: 14,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [],
      divPerMap: 0.25,
      loot: 'A sellable Temple about every 4 maps, Artifacts of the Vaal, Soul Cores',
      atlas: 'Power Struggle + 3 Incursion points',
      prep: ['Do Alva in every map', 'Sell good temples (Doryani\'s Institute, Locus of Corruption)'],
      sources: [AOEAH],
      basis: 'guess',
      atlasTree: { contents: ['incursion'] },
      trees: [
        { label: '10-Thread Incursion', by: 'Path of Chigurh', site: 'poeatlasplanner.com', url: 'https://poeatlasplanner.com/guides/best-atlas-tree#chigurh-incursion' }
      ]
    }
  ]
}

// PoE2 (4 Dec 2026): 0.5.5 Forbidden Rites guides, priced live from poe.ninja (exalted).
// Gerhard: PoE2 is playable now; only slight changes expected at 1.0 (11 Dec), so the
// table is flagged unsure until it's checked against the 1.0 patch notes and guides.
// Tablets are rare items (not on poe.ninja), so their share per map is costDivPerMap.
// Community trees (4 Dec 2026): Fubgun's 0.5 page on mobalytics.gg, one variant per
// strategy (the ?ws-… query opens that variant; if mobalytics renames it, the link
// still opens the page). No Make tree: GGG's PoE2 export (poe2-skilltree-export) has
// the passive tree only, no atlas data, so there's nothing to generate from.
const AOEAH2 = 'https://www.aoeah.com/news/4781--poe-2-055-best-atlas-tree--map-farming-strats-forbidden-rites'
const AOEAH2_RITUAL = 'https://www.aoeah.com/news/4797--poe-2-055-ritual-farm-atlas-tree-tablets-altar-type--strategy'
const MMOSO2 = 'https://www.mmoso.com/news/path-of-exile-2-currency-farming-guide'
const MOBA2 = 'https://mobalytics.gg/poe-2/atlas-trees/all-mechanics-farming-strategy'
const FUB2 = 'https://mobalytics.gg/poe-2/atlas-trees/fubgun-atlas-tree-strats'
function fub2 (label: string, variant: string): TreeLink {
  return { label: `${label} (0.5)`, by: 'Fubgun', site: 'mobalytics.gg', url: `${FUB2}?ws-ngf5-f7d82102-7e77-4a44-ad24-33b67e8ae7bf=activeVariantId%2C${variant}` }
}

const POE2: StrategyTable = {
  league: '0.5.5 Forbidden Rites',
  updated: '2026-12-04',
  unsure: 'Unsure: PoE2 rows are from 0.5.5 guides (Sep 2026). 1.0 (11 Dec) rebuilt the core Atlas tree (75 points), so node names here are from 0.5; Amanamu void omens are now a chance drop and the Chaotic Ritual omens are gone. Your own runs replace these rows after 10 maps.',
  strategies: [
    {
      id: 'p2-abyss-omens',
      name: 'Abyss omens (Amanamu)',
      mechanic: 'Abyss',
      effort: 3,
      build: 'mid',
      mapsPerHour: 10,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }, { name: 'Exalted Orb', qty: 3 }],
      startup: [],
      drops: [{ name: 'Omen of Light', qty: 1 }],
      costDivPerMap: 0.05,
      costNote: 'Abyss + Overseer + Irradiated Tablet (10–20 ex each, 10 uses)',
      loot: 'Omen of Light (1–2 per juiced map), Omen of Abyssal Echoes, Kulemak\'s Invitation and Ancient Abyssal Bones from the Lightless Void, ilvl 82 rare jewellery',
      atlas: 'Abyss nodes (Vile Treasure, Close to the Surface, Lord of the Pit Proliferation); Amanamu faction; Hilda as Atlas master for extra Rogue Exiles',
      prep: ['Six-mod waystones, Abyss + Overseer + Irradiated Tablet', 'Pull Amanamu rares from the pits first; never skip Lightless Void', 'Skip Survival of the Fittest (caps omens at one per rare)'],
      sources: [AOEAH2, MMOSO2],
      basis: 'source',
      trees: [fub2('Currency Abyss', '1'), fub2('Abyss Rares', '4')]
    },
    {
      id: 'p2-ritual-omens',
      name: 'Ritual omens + deferral',
      mechanic: 'Ritual',
      effort: 3,
      build: 'mid',
      mapsPerHour: 8,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }, { name: 'Exalted Orb', qty: 3 }],
      startup: [],
      drops: [],
      divPerMap: 1.4,
      costDivPerMap: 0.43,
      costNote: '2 rare Ritual Tablets (omen chance) + Freedom of Faith + Head of the King share',
      loot: 'Omens (Omen of Sinistral Erasure and other purple omens), deferred Mageblood / Headhunter, Sacred Blossoms',
      atlas: 'Ritual nodes (Karth quest chain), Patient Devotion, Royal Lenience; skip Man Trap and Survival of the Fittest',
      prep: ['T15+ waystones (area level 79), 20 %+ pack size, six mods', 'Finish all three Rituals per map; defer the big items', 'Guide sample: 30 maps cost ~13 div in tablets and returned ~42 div'],
      sources: [AOEAH2_RITUAL, AOEAH2],
      basis: 'source',
      trees: [fub2('Ritual Belts', 'default-variant')]
    },
    {
      id: 'p2-breach-genesis',
      name: 'Breach splinters (Genesis Tree)',
      mechanic: 'Breach',
      effort: 2,
      build: 'any',
      mapsPerHour: 12,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [],
      divPerMap: 1.8,
      costDivPerMap: 0.1,
      costNote: 'Breach Tablets (splinter quantity, 15–40 ex each)',
      loot: 'Breach Splinters, Wombgifts (Lavish ones sell best), Genesis Tree belts and rings, catalysts',
      atlas: 'Breach cluster; four Breach Tablets on a city biome; Jado at the Seal Vault',
      prep: ['T14–T16 waystones with Breach Tablets (splinter quantity)', 'Turn splinters in at the Genesis Tree; sell belts, rings and Wombgifts', 'Nerfed in 0.5.5 (fewer maximum Breaches): check after 1.0'],
      sources: [MMOSO2, AOEAH2],
      basis: 'source',
      trees: [fub2('Breach Rares', '3')]
    },
    {
      id: 'p2-expedition',
      name: 'Expedition + logbooks',
      mechanic: 'Expedition',
      effort: 4,
      build: 'strong',
      mapsPerHour: 8,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }, { name: 'Exalted Orb', qty: 3 }, { name: 'Chaos Orb', qty: 1 }],
      startup: [],
      drops: [],
      divPerMap: 2,
      costDivPerMap: 0.13,
      costNote: 'Irradiated tablets (rarity, rare monsters), ~1.3 div per 10 maps',
      loot: 'Currency chests (2+ div each), Verisium, remnant runes, logbooks (Olroth\'s Conviction sells for ~38 div)',
      atlas: 'Expedition nodes; Jado as Atlas master (extra missions, remnant rerolls)',
      prep: ['Six-mod quantity waystones, corrupt T16 for ilvl 82', 'Stack remnants on the big chests', 'Run or sell logbooks; needs a build that handles giga-juiced rares'],
      sources: [AOEAH2, MMOSO2],
      basis: 'guess',
      trees: [fub2('Expedition', '2')]
    },
    {
      id: 'p2-delirium-rush',
      name: 'Delirium travel-map rush',
      mechanic: 'Delirium',
      effort: 2,
      build: 'mid',
      mapsPerHour: 15,
      perMap: [],
      startup: [],
      drops: [],
      divPerMap: 0.33,
      loot: 'Simulacrum Splinters, distilled emotions, Citadel fragments',
      atlas: 'No atlas points needed (off-atlas); Delirium nodes help',
      prep: ['Rush the Delirium boss on travel maps', 'Sell Simulacrum Splinters in bulk or run Simulacrum', 'Strong builds: three Delirium Tablets and 8-mod maps for lineage gems'],
      sources: [AOEAH2, MMOSO2, MOBA2],
      basis: 'source',
      trees: [fub2('Deli Rush', '6')]
    }
  ]
}

export function strategyTable (game: Game): StrategyTable {
  return game === 'poe2' ? POE2 : POE1
}
