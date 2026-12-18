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
  // where this row's figures come from, when, and how far to trust them: `label` replaces
  // "estimate" / "rough guess" on the row, `note` is its tooltip (13 Dec 2026)
  figures?: { label: string, note: string }
  // ready-made atlas tree: content ids for that game's tree generator (PoE1:
  // atlas/atlas-generator.ts CONTENTS); built from GGG's own atlas data only
  atlasTree?: { contents: string[] }
  // community trees, best known first (1–3)
  trees?: TreeLink[]
  // named guides and videos by creator (17 Dec 2026, Gerhard: "im sure not only fubgun has
  // guides"): shown as "label · by" in the open row, best first, where Sources only shows hosts
  guides?: TreeLink[]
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
  updated: '2026-12-17',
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
      ],
      guides: [video('Essence farming, 30+ div/h (3.30)', 'FGKorbyn21', 'H4xsYFChAEU'), video('Early alch-and-go essences (3.30)', 'ImSidVicious', 'u7ZumM-D1cU'), video('Low-investment essence farm (3.30)', 'Peuget2', '3rbi0oNUKds')]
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
      ],
      guides: [video('Alch-and-go T16 Harvest (3.30)', 'Allie', 'sokGw5Pqhhg'), video('Harvest, 25+ div/h (3.30)', 'bLut', 'EAU64ZsABF4'), video('Cheap alch-and-go Harvest (3.30)', 'Big Ducks', 'LQsi_3mE5DA')]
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
      ],
      guides: [video('Ultimatum guide and tier list (3.30)', 'emiracle', 'pLP77e44NaQ'), video('Ultimatum, 20+ div/h (3.30)', 'Raychich', 'zazW5Vv9ro8'), video('Ultimatum setup (3.30)', 'POEGuy', 'yyhxb6JfVqQ')]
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
      ],
      guides: [video('Stacked Deck farming (3.30)', 'rhino9192', 'eLIsJvrFWK4'), video('50 Harvest maps, 1,200 Stacked Decks (3.30)', 'Zilax', 'A40qj5H59V4')]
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
      ],
      guides: [video('T16 Blight as a league start farm (3.30)', 'Zizaran', 'iyUTP_oMTj0'), video('Good loot from Blight (3.30)', 'Zizaran', 'fZ9AeQgjiT0'), video('Easy Blight, 10-12 div/h (3.30)', 'Ragnivar', 'Yi99AhG2mXU')]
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
      ],
      guides: [video('No-prep Simulacrum farming', 'Master T', 'CG0ulNVZKqU')]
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
      ],
      guides: [video('Full Legion guide', 'Fubgun', 'yehWdaA8EPk'), video('Schism Legion rare stacking (3.30)', 'KingPinUwU', 'lKpuhzZCGns'), video('Legion, 3 div per map (3.30)', 'ImSidVicious', '-CZXsivb3QE')]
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
      ],
      guides: [video('Incursion, 22 div/h (3.30)', 'Hayura', 'mpxCcnZpmtg'), video('Temple rushing (3.30)', 'Warlug', 'aPr1jHhp4uY'), video('Selling 3-map temples (3.30)', 'Cyn', 'SqcuaGyntiI')]
    }
  ]
}

// PoE2 (13 Dec 2026): rows refreshed for 1.0 Conquerors of Wraeclast (launched 11 Dec),
// on Gerhard's "Refresh rows for 1.0". Mechanics, node names, tablets and tips come from
// guides written for 1.0 (below). Two days after launch no guide had measured profit yet
// (conquestcapped's tier list calls itself "a day-one consensus, not a measured result"),
// so every figure is our estimate (basis 'guess'): the 0.5.5 guide number, lowered where
// 1.0 cut the loot (Amanamu void omens now a chance drop, Chaotic Ritual omens gone).
// Priced live from poe.ninja (exalted). Tablets are rare items (not on poe.ninja), so
// their share per map is costDivPerMap. Re-check once 1.0 guides publish real numbers.
// Mechanic tree names: 1.0 rebuilt only the core Atlas tree (75 points); the mechanic
// trees kept their names (conquestcapped's 1.0 Abyss page lists the same keystones).
// Community trees: Fubgun's 1.0 Atlas progression video first (the most watched 1.0 atlas
// video), then poeatlasplanner's 1.0 trees (Atlas 1.0.0.2) for the mechanic part. No Make
// tree: GGG's PoE2 export has the passive tree only, no atlas data.
// Undo: git revert this PR on dev (brings back the 0.5.5 rows and the old warning).
const CC2 = 'https://conquestcapped.com/guides/path-of-exile-2'
const CC2_TIERS = `${CC2}/farming-tier-list/`
const CC2_ATLAS = `${CC2}/atlas-tree/`
const CC2_ABYSS = `${CC2}/abyss-farming/`
const CC2_RITUAL = `${CC2}/ritual-farming/`
const CC2_BREACH = `${CC2}/breach-farming/`
const CC2_EXPEDITION = `${CC2}/expedition-farming-atlas/`
const CC2_BOSS = `${CC2}/boss-rush-farming/`
const CC2_DELIRIUM = `${CC2}/delirium-farming/`
const RB2 = 'https://rankedboost.com/path-of-exile-2/farming/'
const AOEAH2_10 = 'https://www.aoeah.com/news/4955--poe-2-10-atlas-tree--map-farming-strategies-conquerors-of-wraeclast'
// 17 Dec 2026 link review (Gerhard: "the strategy advisor still has 0.5 links" and "review
// all the links please"): every link below was read on 16-17 Dec and is written for 1.0.
// Dropped: AOEAH's two 0.5.5 pages, MMOSO (0.5.5, a currency seller) and Fubgun's 0.5
// Mobalytics trees. Videos were picked by views in poebuilds.cc's 1.0 farming index (YouTube
// itself couldn't be read from here). conquestcapped leads where it has the most concrete
// 1.0 setup. Fubgun stays where he is the most watched or most cited (atlas progression,
// Grand Expedition).
const AOEAH2_GENESIS = 'https://www.aoeah.com/news/4982--poe-2-10-best-genesis-tree-builds--breach-farming-guide'
const IC2_ABYSS = 'https://instant-carry.com/blog/poe-2-abyss-farming-guide/'
const PLANNER2 = 'https://poeatlasplanner.com/poe2/best-atlas-tree'
// 17 Dec 2026 refresh (Gerhard: "also look at updating the profit advisor data"): the
// tier list now prices the drops and gives the first 1.0 creator figure (Fubgun, Grand
// Expedition); AOEAH's 1.0 farming page (14 Dec) gives the Expedition and Breach setups;
// metaroad and conquestcapped's faction page give the Conquerors castle loop; patch
// 1.0.0c (16 Dec) halved endgame troop gold. Still no tracked divines-per-hour session.
const META2 = 'https://metaroad.gg/poe2/walkthroughs/poe2-conquerors-of-wraeclast-league-guide'
const CC2_FACTION = `${CC2}/best-faction/`
const PGG2_ARMY = 'https://pathofexile.gg/conquerors-of-wraeclast-army-troops-guide/'
const VAULT2 = 'https://www.poe-vault.com/poe2/guides/conquerors-of-wraeclast'
const FUB2_10: TreeLink = { label: 'Atlas progression (1.0)', by: 'Fubgun', site: 'youtube.com', url: 'https://www.youtube.com/watch?v=GahO1wpslg8' }
function planner2 (label: string, by: string): TreeLink {
  // poeatlasplanner keeps its 1.0 trees on one list page (each tree's own link is a long
  // hash), so the chip says it opens the list
  return { label: `${label} (1.0 tree list)`, by, site: 'poeatlasplanner.com', url: PLANNER2 }
}
function video (label: string, by: string, id: string): TreeLink {
  return { label, by, site: 'youtube.com', url: `https://www.youtube.com/watch?v=${id}` }
}

const POE2: StrategyTable = {
  league: '1.0 Conquerors of Wraeclast',
  updated: '2026-12-17',
  unsure: 'PoE2 1.0 rows (17 Dec, patch 1.0.0c): mechanics, Atlas nodes and tips are from 1.0 guides. Only Grand Expedition has a 1.0 figure (a creator\'s estimate); the rest are rough estimates carried over from 0.5 and lowered where 1.0 cut the loot. Hover a row\'s label for where its figures come from. Your own runs replace a row after 10 maps.',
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
      // 0.5: about one Omen of Light per juiced map; 1.0 made Amanamu's void omens a
      // chance drop, so we count half (estimate)
      drops: [{ name: 'Omen of Light', qty: 0.5 }],
      costDivPerMap: 0.05,
      costNote: 'Abyss Precursor Tablet (10 uses) + Overseer or Irradiated Tablet',
      loot: 'Omen of Light and Omen of Abyssal Echoes (now a chance drop, not sure), Abyssal bones, Rogue Exile currency chests, ilvl 82 rare jewellery',
      atlas: 'Abyss keystones Balance of Power (pick Amanamu), Vile Treasures, Lord of the Pit; notables Close to the Surface, Stir the Swarm, Sprawling Rupture; Hilda as Atlas master for extra Rogue Exiles',
      prep: ['Abyss Precursor Tablet (or the unique Unforeseen Consequences for 14–18 extra Abysses)', 'Drag Amanamu rares out of the void before you kill them: a kill inside it drops only Omen of the Liege', '1.0: void omens are no longer a sure drop, so judge it by your own runs'],
      sources: [CC2_ABYSS, CC2_TIERS, IC2_ABYSS, RB2, CC2_ATLAS],
      basis: 'guess',
      figures: { label: 'early 1.0 estimate', note: 'Weak: the 0.5.5 guides (AOEAH, Sep 2026; no longer linked as it covers 0.5) gave about one Omen of Light per juiced map; 1.0 made Amanamu\'s void omens a chance drop and no guide has the new rate yet, so we count half an omen per map (our guess, 13 Dec 2026, still the best we have on 17 Dec). conquestcapped prices Omen of Light at about 3.2 div and one creator now rates Abyss B. The omen is priced live from poe.ninja.' },
      trees: [FUB2_10, planner2('Abyss omens', 'poe bota')],
      guides: [video('Abyss league start farm (1.0)', 'DropGrifter', 'I1qG0_UDn-o')]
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
      // 0.5 guide: 1.4 div/map, part of it the four Chaotic omens 1.0 removed (estimate)
      divPerMap: 1.1,
      costDivPerMap: 0.43,
      costNote: '2 rare Ritual Tablets + Head of the King share',
      loot: 'Crafting omens (Omen of Whittling sold best at launch), deferred chase uniques, Sacred Blossoms; the four Chaotic omens no longer drop',
      atlas: 'Ritual tree: Reborn in Shadow, Bring Forth the Unseen and Royal Tithe first; Patient Devotion makes deferring cheaper; Invigorated Sacrifices set to Favours. Tablets: Freedom of Faith, plus omen chance or cheaper rerolls (conquestcapped, 13 Dec)',
      prep: ['High pack size waystones: every extra monster is revived for more Tribute', 'Take cheap items, defer the expensive ones so they come back cheaper; keep 1,000–1,500 Tribute after your last reroll', '1.0: Omen of Chaotic Rarity, Quantity, Monsters and Effectiveness are gone'],
      sources: [CC2_RITUAL, CC2_TIERS, RB2, CC2_ATLAS],
      basis: 'guess',
      figures: { label: 'early 1.0 estimate', note: 'Weak: the 0.5.5 Ritual guide (AOEAH, Sep 2026; no longer linked as it covers 0.5) gave 1.4 div per map; 1.0 removed the four Chaotic omens, so we lowered it to 1.1 (our guess, 13 Dec 2026). Valued at today\'s poe.ninja divine price.' },
      trees: [FUB2_10]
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
      costNote: 'Breach Tablets (splinter quantity)',
      loot: 'Breach Splinters, catalysts, Genesis Tree rings, belts and amulets (1.0: Lament, Portent, Absent and Corona amulets no longer always come out Normal)',
      atlas: 'Breach notables Crumbling Walls, Frantic Invasion, Rising Pyre, Xesht\'s Madness (names from 0.5); Breach Tablets',
      prep: ['Three Breach Tablets for Hemorrh quantity (other mods don\'t matter); tier 14, then 15-16 when the build can', 'Party play is faster: everyone gets Hemorrh and only the host needs the Atlas and the Breach quest. 1.0 needs about 15-16 maps to cap Hemorrh, twice 0.5', 'Feed the Genesis Tree for catalysts early, amulets (ilvl 75+ Womb Gifts) and belts; sell rings, belts and amulets'],
      sources: [CC2_BREACH, AOEAH2_GENESIS, CC2_TIERS, AOEAH2_10, RB2, CC2_ATLAS],
      basis: 'guess',
      figures: { label: '0.5 figure, 1.0 unchecked', note: 'The 0.5.5 guide figure (MMOSO and AOEAH, Sep 2026; no longer linked as they cover 0.5), kept on 17 Dec 2026: AOEAH\'s 1.0 page (14 Dec) gives only item prices (amulets several div on day one, minion belts 5-20 div on days 2-3), and creators rate Breach anywhere from A to C. Valued at today\'s poe.ninja divine price.' },
      trees: [FUB2_10, planner2('Breach Wombgifts', 'poe bota')],
      guides: [video('Breach guide (1.0)', 'SaVeQ', '41u9rbDpe4A')]
    },
    {
      id: 'p2-expedition',
      name: 'Grand Expedition chest runs',
      mechanic: 'Expedition',
      effort: 2,
      build: 'any',
      mapsPerHour: 10,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [],
      // Fubgun (via conquestcapped and AOEAH, 14-16 Dec): 20+ divines in 3-4 hours of chest
      // runs on day two, about 5.5 div an hour; split over our 10 maps an hour
      divPerMap: 0.55,
      loot: 'Currency chests (Divine Orbs, Alloys, Fluxes, runes), Remnants worth a Divine or more, Verisium; Expedition Logbooks (about 0.5 div each)',
      atlas: 'Water biome cluster (more contained currency), Mountain biome and generic rarity nodes; Expedition tree: 1 point in Remnants, 2 in Amount of Life. Doryani is the only Atlas master worth taking (extra revive); skip wisp, strongbox, essence and Rogue Exile nodes',
      prep: ['Tier 15 Waystones, alch and go (Exalted Orbs for more rarity if you like): AOEAH says greater and perfect currency only drop at tier 15', 'Open the currency chests and skip most Remnants: fight only those worth a Divine or more, never the 2 Exalt or 2 Chaos ones', 'Unlock Grand Expedition in Act 6 at the Ziggurat Refuge, then kill the five bosses for the Expedition points; no tablets needed'],
      sources: [CC2_EXPEDITION, CC2_TIERS, AOEAH2_10, CC2_ATLAS],
      basis: 'source',
      figures: { label: '1.0 creator estimate', note: 'Fubgun\'s day-two estimate of 20+ divines in 3-4 hours (reported by conquestcapped and AOEAH, 14-16 Dec 2026), spread over 10 maps an hour (our guess at the pace). Not a tracked session. Valued at today\'s poe.ninja divine price.' },
      trees: [FUB2_10, planner2('Grand Expedition and logbooks', 'Fubgun, poe bota')],
      guides: [video('Expedition currency farm (1.0)', 'DEADRABB1T', 'XgC_zWCdiWc'), video('Grand Expedition, a Mageblood in 24 hours (1.0)', 'BawLoch', 'dZs5KQBRPo4'), video('First 50 divines, Expedition (1.0)', 'Moxsy', 'rhr1NCbrztQ')]
    },
    {
      id: 'p2-boss-rush',
      name: 'Boss rush (Citadels and Halls)',
      mechanic: 'Bosses',
      effort: 3,
      build: 'strong',
      mapsPerHour: 20,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }, { name: 'Exalted Orb', qty: 2 }],
      startup: [],
      drops: [],
      // no 1.0 figure anywhere: our placeholder until the player's own runs
      divPerMap: 0.3,
      loot: 'Crisis Fragments (Citadel bosses, open the Arbiter of Ash), Origin Spark and Origin Cradle (Patriarch and Matriarch Halls, open the Arbiter of Divinity), Lineage Supports, boss uniques',
      atlas: 'Core tree notables that add waystones from map bosses first; Doryani as Atlas master reveals a nearby Citadel, Jado raises Lineage Support drops',
      prep: ['Waystones with high waystone drop chance (1.0: the tablet "Waystones found" mod no longer raises fragment drops, the waystone\'s own mod does)', 'Several boss maps end on one death; held castles and commanders help reach boss maps', 'Since 1.0.0b the Arbiter of Ash and Arbiter of Divinity give Atlas points on every kill', 'Placeholder figure: no guide has measured boss rush in 1.0 yet (conquestcapped prices Weathered Crisis Fragments and Origin Sparks at about 1.8 div each)'],
      sources: [CC2_BOSS, CC2_TIERS, RB2, CC2_ATLAS],
      basis: 'guess',
      figures: { label: 'placeholder', note: 'Weakest row: no guide has a 0.5 or 1.0 figure for boss rush, so 0.3 div per map at 20 maps an hour is our placeholder (13 Dec 2026), and 1.0 lowered fragment drops. Run it 10 maps to get your own number.' },
      trees: [FUB2_10],
      guides: [video('Full Atlas farming strategy (1.0)', 'ronarray', 'fyya0-rJvsE'), video('Farming divines early', 'Duleblade', 'u0cVSWGu_Eg')]
    },
    {
      id: 'p2-conquerors-castles',
      name: 'Castle maps + commanders',
      mechanic: 'Conquerors',
      effort: 4,
      build: 'mid',
      mapsPerHour: 8,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [],
      // no figure anywhere: our placeholder until the player's own runs
      divPerMap: 0.4,
      loot: 'Castle treasuries (gold, rare items, Forgemarks and Sanguar reforging currency), Hunting Grounds maps with richer modifiers, your faction\'s item rarity from held castles, commander loot (no gold)',
      atlas: 'Finish the endgame story (three castles and Sevira), then hold castles: each raises item rarity for the faction and opens its Hunting Grounds. Send commanders down cheap Waystone queues with tablets for the loot you want',
      prep: ['1.0.0c: endgame troop gold halved and each mission ends with a gold cache for the map owner', 'Mark of Silas on an enemy castle first drains its garrison; a castle your faction retakes resets its Hunting Grounds', 'Keep the castle producing troops: commanders and battles use them up', 'Placeholder figure: nobody has measured castle farming yet'],
      sources: [META2, CC2_FACTION, PGG2_ARMY, VAULT2, CC2_TIERS, CC2_ATLAS],
      basis: 'guess',
      figures: { label: 'placeholder', note: 'No guide has a figure for castle farming (17 Dec 2026); one creator rates castles, treasuries and commanders A tier, others leave them unrated. 0.4 div per map is our placeholder. Run it 10 maps to get your own number.' },
      trees: [FUB2_10]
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
      loot: 'Simulacrum Splinters (1.0: they drop during the encounter, not held back to the end), distilled emotions, Liquid Emotions',
      atlas: 'Delirium has its own points in 1.0 (1 per Willow Delirium map boss, 3 per Tangmazu kill): take "Is this about me... or you?" first, it is needed for Splinters, then Recurring Nightmares. One Delirium Tablet beside other tablets (conquestcapped, 13 Dec)',
      prep: ['Splinters need level 75+ maps; push the fog bank to 200% before your best Waystones', 'Rush the Delirium fog on travel maps', 'Sell Simulacrum Splinters in bulk or run Simulacrum (300 splinters)', 'Heavy farming pushes emotion prices down'],
      sources: [CC2_DELIRIUM, CC2_TIERS, RB2, CC2_ATLAS],
      basis: 'guess',
      figures: { label: '0.5 figure, 1.0 unchecked', note: 'The 0.5.5 guide figure (AOEAH, Sep 2026; no longer linked as it covers 0.5), kept as is on 13 Dec 2026: 1.0 only changed when Simulacrum Splinters drop. Valued at today\'s poe.ninja divine price.' },
      trees: [FUB2_10]
    }
  ]
}

export function strategyTable (game: Game): StrategyTable {
  return game === 'poe2' ? POE2 : POE1
}
