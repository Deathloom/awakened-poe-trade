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
  // no guide has a profit figure for this game version yet (20 Dec 2026, Gerhard: "I need
  // accuracy"): the row shows its setup and links but no profit, and sorts last, instead
  // of a figure carried over from an older version. Leave divPerMap and drops empty.
  noFigure?: boolean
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
// 17 Dec 2026 refresh (Gerhard: "also look at updating the profit advisor data"): the
// tier list now prices the drops and gives the first 1.0 creator figure (Fubgun, Grand
// Expedition); AOEAH's 1.0 farming page (14 Dec) gives the Expedition and Breach setups;
// metaroad and conquestcapped's faction page give the Conquerors castle loop; patch
// 1.0.0c (16 Dec) halved endgame troop gold. Still no tracked divines-per-hour session.
const META2 = 'https://metaroad.gg/poe2/walkthroughs/poe2-conquerors-of-wraeclast-league-guide'
const CC2_FACTION = `${CC2}/best-faction/`
const PGG2_ARMY = 'https://pathofexile.gg/conquerors-of-wraeclast-army-troops-guide/'
const VAULT2 = 'https://www.poe-vault.com/poe2/guides/conquerors-of-wraeclast'
// 20 Dec 2026 refresh (Gerhard: "Proceed with orbhoarder", the Sunday strategy refresh): no
// patch after 1.0.0c (hotfix 5, 18 Dec). farmofexile's two Abyss pages (updated 20 Dec) give
// the first 1.0 per-map figures: Amanamu's void omens almost never drop on the surface any
// more, the money is in the Depths (Kulemak's Invitation), and Ulaman with Rogue Exiles in city
// maps is the stronger Abyss farm (AOEAH 18 Dec and Sheepishly also pick Ulaman). New week-two
// guides from poebuilds.cc's 1.0 index (YouTube itself still can't be read from here).
// conquestcapped's tier list and faction page are unchanged since 13 Dec.
// Undo: revert this PR on dev (brings back the 17 Dec rows).
const FOE2_AMANAMU = 'https://farmofexile.com/poe2/article/amanamu-abyss-farming-for-omens-and-invitations'
const FOE2_ULAMAN = 'https://farmofexile.com/poe2/article/abyss-city-farm-with-ulaman'
// 20 Dec 2026 accuracy pass (Gerhard on beta.3: "some of them are still on 0.5 … I need
// accuracy. Also the atlas tree links are different compared to … the guides"): every row
// was checked again against 1.0 sources. Rows with no 1.0 figure anywhere (Breach,
// Delirium, boss rush, castles) no longer carry a 0.5 or made-up figure: noFigure shows
// them without profit, last. Ritual now uses farmofexile's recorded 1.0 sample. Atlas node
// names are the 1.0 names from conquestcapped's mechanic pages (12-13 Dec). The Atlas tree
// chips are now real trees (poeatlasplanner planner links for Atlas 1.0.0.2, each opening
// that exact tree), not a generic video plus a list page; videos stay under Guides.
// Undo: revert this PR on dev (brings back the 20 Dec morning rows).
const FOE2_RITUAL = 'https://farmofexile.com/poe2/article/ritual-omen-farming-with-head-of-the-king-chains'
const FOE2_KULEMAK = 'https://farmofexile.com/poe2/article/vessel-of-kulemak-empowered'
// poeatlasplanner's 1.0 trees (Atlas 1.0.0.2): the planner link carries the whole tree
function tree2 (label: string, by: string, code: string): TreeLink {
  return { label, by, site: 'poeatlasplanner.com', url: `https://poeatlasplanner.com/poe2/atlas-tree#p2=${code}` }
}
const CORE2 = tree2('Core Atlas, 75 points (1.0)', 'Fubgun', 'WyIxLjAuMC4yIiwiQXRsYXMiLHsiQXRsYXMiOlsiMTA3NDUiLCIyNjA3NyIsIjE5NjMiLCI5NDQ3IiwiNDMxNTkiLCI5MTUzIiwiNTMwMzMiLCI0NzM1NSIsIjgwNjQiLCI0NzI5NiIsIjU2MzIxIiwiNTg4NTYiLCI0NjUwOSIsIjYzODEwIiwiMTYyMSIsIjU0MzQxIiwiMTI0MiIsIjM5NDg3IiwiMjM4NTEiLCIzNTY3OCIsIjg2NTIiLCI1MzYwNSIsIjYyNzgxIiwiOTczNSIsIjE0NzQ3IiwiMTY4OTUiLCIxNzA5NiIsIjIxNTEyIiwiNTk2MjAiLCIxNjc1OCIsIjY0ODM4IiwiNTI0NzQiLCI1MzM0MyIsIjI1NzY4IiwiMTk0OCIsIjQ3ODk3IiwiMzUyOTIiLCI1NTc5NyIsIjQwMjkwIiwiNDEwOTQiLCIzMjY0OSIsIjY0MjUzIiwiNDU3OTUiLCIzNjUyNyIsIjI2OTg4IiwiMTQ0NzIiLCI1NTY3NSIsIjEzODk3IiwiNTIwODEiLCI1NDExMSIsIjQ5NDMwIiwiNTQwMSIsIjU4MjczIiwiNjI1ODciLCIzOTc5NSIsIjI0MjciLCI3MTciLCIzNTI3MiIsIjI4NDcyIiwiMzkwNjciLCI0NTgyOSIsIjE3MDczIiwiMjAyNTQiLCIxNjM3OCIsIjMzMDA5IiwiNTA2NzIiLCIyMDAyMyIsIjM4Mzc4IiwiMzM5MTAiLCI1NDI0NSIsIjY0Njc1IiwiMzAyNzAiLCIyOTE5NCIsIjQ1Mzg3IiwiNTY2NjgiLCIyNjUzMSIsIjIzNTU0Il0sIlJpdHVhbCI6W10sIkJyZWFjaCI6W10sIkRlbGlyaXVtIjpbXSwiQWJ5c3MiOltdLCJJbmN1cnNpb24iOltdLCJFeHBlZGl0aW9uIjpbXX0seyJBdGxhcyI6NzUsIlJpdHVhbCI6MzYsIkJyZWFjaCI6MzIsIkRlbGlyaXVtIjozMSwiQWJ5c3MiOjM1LCJJbmN1cnNpb24iOjM2LCJFeHBlZGl0aW9uIjoyNH0seyJBdGxhcyI6eyI3MTciOiIzIiwiMTI0MiI6IjIiLCIyNDI3IjoiMSIsIjU0MDEiOiIzIiwiODY1MiI6IjQiLCIxNDQ3MiI6IjEiLCIxNjc1OCI6IjMiLCIyNjUzMSI6IjEiLCIyNjk4OCI6IjIiLCIzMDI3MCI6IjEiLCIzMjY0OSI6IjEiLCIzNTI3MiI6IjEiLCIzNTY3OCI6IjEiLCIzNjUyNyI6IjIiLCIzOTQ4NyI6IjMiLCIzOTc5NSI6IjMiLCI0NTM4NyI6IjIiLCI0NTc5NSI6IjIiLCI0NTgyOSI6IjMiLCI0OTQzMCI6IjMiLCI1MjQ3NCI6IjIiLCI1NDExMSI6IjMiLCI1NDI0NSI6IjEiLCI1NDM0MSI6IjEiLCI1NTY3NSI6IjIiLCI2MjU4NyI6IjEiLCI2MzgxMCI6IjQiLCI2NDI1MyI6IjMiLCI2NDY3NSI6IjEiLCI2NDgzOCI6IjEifX1d')
const ABYSS2_TREE = tree2('Abyss tree, Amanamu + omens (1.0)', 'poe bota', 'WyIxLjAuMC4yIiwiQWJ5c3MiLHsiQXRsYXMiOltdLCJSaXR1YWwiOltdLCJCcmVhY2giOltdLCJEZWxpcml1bSI6W10sIkFieXNzIjpbIjU5NjU0IiwiNTcxMDciLCIzMjQwIiwiMjUwMDUiLCI2ODQ3IiwiNDgyNTUiLCIxMzU2MyIsIjM1ODg2IiwiMjYyMzAiLCI0MTUxNSIsIjUzNjA5IiwiMzU0NjkiLCI0NDE0IiwiNDk4ODciLCI1OTcyNiIsIjM5MDU0IiwiMTU0NDQiLCI2NDg3OCIsIjk2NSIsIjI1NTI0IiwiNDM1NyIsIjI4NzEyIiwiNDYwNTYiLCIxNTM5OSIsIjYyNDcxIiwiMTM3ODQiLCIzNDM0NCIsIjYyOTQzIiwiMzU3MCIsIjQzOTEyIiwiMjUzMzkiLCIyNjMwNiIsIjQzNDM0IiwiNTMzNzgiLCI1OTg3NCJdLCJJbmN1cnNpb24iOltdLCJFeHBlZGl0aW9uIjpbXX0seyJBdGxhcyI6NzUsIlJpdHVhbCI6MzYsIkJyZWFjaCI6MzIsIkRlbGlyaXVtIjozMSwiQWJ5c3MiOjM1LCJJbmN1cnNpb24iOjM2LCJFeHBlZGl0aW9uIjoyNH0seyJBYnlzcyI6eyI5NjUiOiIxIiwiMjU1MjQiOiIyIiwiMzU0NjkiOiIyIn19XQ')
const BREACH2_TREE = tree2('Breach tree, Wombgifts (1.0)', 'poe bota', 'WyIxLjAuMC4yIiwiQnJlYWNoIix7IkF0bGFzIjpbXSwiUml0dWFsIjpbXSwiQnJlYWNoIjpbIjE2ODYiLCIxODM2NSIsIjI5OTg3IiwiMjU1NDciLCI0ODE4MyIsIjQ4NzEiLCI2MzU0MCIsIjIxMjUyIiwiMTM1NTMiLCI1NjAxOSIsIjI4MDkwIiwiMjgzNzIiLCIyNDM5MiIsIjQwNTAiLCIxMjExOSIsIjEyMDQyIiwiNTI4NjgiLCIxNjk2MiIsIjUzMzk0IiwiMzY3OTMiLCI2MzgwOSIsIjI0ODY5IiwiMjkyNDUiLCI1MzI0OCIsIjI0ODc3IiwiNTI2NjQiLCIyNjkxIiwiNTc1MTQiLCI2Mzg0NiIsIjI0NjIwIl0sIkRlbGlyaXVtIjpbXSwiQWJ5c3MiOltdLCJJbmN1cnNpb24iOltdLCJFeHBlZGl0aW9uIjpbXX0seyJBdGxhcyI6NzUsIlJpdHVhbCI6MzYsIkJyZWFjaCI6MzIsIkRlbGlyaXVtIjozMSwiQWJ5c3MiOjM1LCJJbmN1cnNpb24iOjM2LCJFeHBlZGl0aW9uIjoyNH0seyJCcmVhY2giOnsiNDg3MSI6IjEiLCIyNDYyMCI6IjIiLCI1NzUxNCI6IjEiLCI2Mzg0NiI6IjEifX1d')
const EXP2_FUB_TREE = tree2('Grand Expedition, Core + Expedition (1.0)', 'Fubgun', 'WyIxLjAuMC4yIiwiRXhwZWRpdGlvbiIseyJBdGxhcyI6WyIxMDc0NSIsIjQzMTU5IiwiOTE1MyIsIjUzMDMzIiwiNTYzMjEiLCI0NjUwOSIsIjYzODEwIiwiMjM4NTEiLCIzNTY3OCIsIjUzNjA1IiwiNjI3ODEiLCIxNjg5NSIsIjE3MDk2IiwiMjE1MTIiLCI1OTYyMCIsIjE2NzU4IiwiNjQ4MzgiLCI5NzM1IiwiMTQ3NDciLCI1MjQ3NCIsIjUzMzQzIiwiMzUyOTIiLCIxNjIxIiwiNDAyOTAiLCI0MTA5NCIsIjMyNjQ5IiwiMjY5ODgiLCIzNjUyNyIsIjE0NDcyIiwiNTU2NzUiLCIxMzg5NyIsIjUyMDgxIiwiNTQxMTEiLCI0OTQzMCIsIjU0MDEiLCI1ODI3MyIsIjM5Nzk1IiwiMjQyNyIsIjcxNyIsIjI4NDcyIiwiMzkwNjciLCIxNzA3MyIsIjIwMjU0IiwiMzMwMDkiLCI1MDY3MiIsIjIwMDIzIiwiMzM5MTAiLCIyOTE5NCIsIjQ1Mzg3IiwiNTY2NjgiLCIyMzU1NCJdLCJSaXR1YWwiOltdLCJCcmVhY2giOltdLCJEZWxpcml1bSI6W10sIkFieXNzIjpbXSwiSW5jdXJzaW9uIjpbXSwiRXhwZWRpdGlvbiI6WyI5MzYwIiwiNjI0MTgiLCIxODMzOSIsIjUzMTQ4IiwiMzcxMzgiLCIxODczMyIsIjMzMjQ4IiwiMTEyOTUiLCIxNjAzNSIsIjUyOTMzIiwiMTgyIiwiMTIwOTAiLCI0NTUzNSIsIjYzMTgzIiwiMTc5OTUiLCI0MjY3MyIsIjExOTE4IiwiMjA5OCIsIjIyOTk3IiwiOTQxOSIsIjU4OTIiLCIzNzkiLCI0MTI5MiIsIjUxODc3Il19LHsiQXRsYXMiOjc1LCJSaXR1YWwiOjM2LCJCcmVhY2giOjMyLCJEZWxpcml1bSI6MzEsIkFieXNzIjozNSwiSW5jdXJzaW9uIjozNiwiRXhwZWRpdGlvbiI6MjR9LHsiQXRsYXMiOnsiNzE3IjoiMSIsIjI0MjciOiIxIiwiNTQwMSI6IjMiLCIxNDQ3MiI6IjEiLCIxNjc1OCI6IjMiLCIyNjk4OCI6IjIiLCIzMjY0OSI6IjEiLCIzNTY3OCI6IjMiLCIzNjUyNyI6IjIiLCIzOTc5NSI6IjMiLCI0NTM4NyI6IjIiLCI0OTQzMCI6IjMiLCI1MjQ3NCI6IjIiLCI1NDExMSI6IjMiLCI1NTY3NSI6IjIiLCI2MzgxMCI6IjQiLCI2NDgzOCI6IjMifSwiRXhwZWRpdGlvbiI6eyIxODIiOiIyIiwiMzc5IjoiMSIsIjEyMDkwIjoiMSIsIjQyNjczIjoiMiIsIjUxODc3IjoiMyIsIjUyOTMzIjoiMSJ9fV0')
const EXP2_LOG_TREE = tree2('Expedition tree, logbooks + Remnants (1.0)', 'poe bota', 'WyIxLjAuMC4yIiwiRXhwZWRpdGlvbiIseyJBdGxhcyI6W10sIlJpdHVhbCI6W10sIkJyZWFjaCI6W10sIkRlbGlyaXVtIjpbXSwiQWJ5c3MiOltdLCJJbmN1cnNpb24iOltdLCJFeHBlZGl0aW9uIjpbIjkzNjAiLCI2MjQxOCIsIjE4MzM5IiwiNTMxNDgiLCIzNzEzOCIsIjE4NzMzIiwiMzMyNDgiLCIxMTI5NSIsIjE2MDM1IiwiNTI5MzMiLCIxODIiLCIxMjA5MCIsIjQ1NTM1IiwiNjMxODMiLCIxNzk5NSIsIjQyNjczIiwiMTE5MTgiLCIyMDk4IiwiMjI5OTciLCI5NDE5IiwiNTg5MiIsIjM3OSIsIjQxMjkyIiwiNTE4NzciXX0seyJBdGxhcyI6NzUsIlJpdHVhbCI6MzYsIkJyZWFjaCI6MzIsIkRlbGlyaXVtIjozMSwiQWJ5c3MiOjM1LCJJbmN1cnNpb24iOjM2LCJFeHBlZGl0aW9uIjoyNH0seyJFeHBlZGl0aW9uIjp7IjE4MiI6IjEiLCIzNzkiOiI2IiwiMTIwOTAiOiIxIiwiNDI2NzMiOiIxIiwiNTE4NzciOiIxIiwiNTI5MzMiOiIxIn19XQ')
const FUB2_PROGRESS = video('Atlas progression (1.0)', 'Fubgun', 'GahO1wpslg8')
function video (label: string, by: string, id: string): TreeLink {
  return { label, by, site: 'youtube.com', url: `https://www.youtube.com/watch?v=${id}` }
}
const NO_FIGURE = 'no 1.0 figure yet'

const POE2: StrategyTable = {
  league: '1.0 Conquerors of Wraeclast',
  updated: '2026-12-20',
  unsure: 'PoE2 1.0 rows (20 Dec, patch 1.0.0c): Abyss and Ritual use recorded 1.0 samples from farmofexile, Grand Expedition a creator\'s estimate. Breach, Delirium, boss rush and castles have no 1.0 figure from any guide yet, so they show no profit and sit at the bottom rather than an old 0.5 number. Hover a row\'s label for its source. Your own runs replace a row after 10 maps.',
  strategies: [
    {
      id: 'p2-abyss-omens',
      name: 'Abyss omens (Amanamu)',
      mechanic: 'Abyss',
      effort: 3,
      build: 'mid',
      mapsPerHour: 10,
      perMap: [{ name: 'Orb of Alchemy', qty: 1 }],
      startup: [],
      drops: [],
      // farmofexile (20 Dec 2026, 1.0): 1.8 div profit a map after 1.49 chaos of setup, about
      // 10 maps an hour, from a 20-map sample; this is that loot before the setup
      divPerMap: 1.85,
      costDivPerMap: 0.05,
      costNote: 'three cheap Abyss Tablets (their mods don\'t reach the Depths)',
      loot: 'Kulemak\'s Invitation (always from the Lightless Void or Dark Domain boss, the biggest share), Omen of Abyssal Echoes, now and then an Omen of Light or a Heart of the Well, Abyssal bones',
      atlas: 'Abyss tree (35 points, 1.0): Vile Treasures on Omens and Balance of Power on Amanamu within the first 20 points, then Lord of the Pit; notables Close to the Surface, Stir the Swarm, Sprawling Rupture, From Below, Dark Depths (conquestcapped, 12 Dec)',
      prep: ['Go below: in 1.0 Omens of Light and Abyssal Echoes almost never drop on the surface, even in juiced maps; the Abyssal Depths, Lightless Voids and Dark Domains carry the value', 'Regular Waystones with three Abyss Tablets: tablet mods don\'t reach the Depths, Waystone mods do', 'Drag Amanamu rares out of the void before you kill them: a kill inside it drops only Omen of the Liege', 'The Ulaman row earns a little more; the guide calls Amanamu not competitive with the top farms yet'],
      sources: [FOE2_AMANAMU, CC2_ABYSS, IC2_ABYSS, AOEAH2_10, CC2_TIERS],
      basis: 'source',
      figures: { label: '1.0 guide sample', note: 'farmofexile\'s 1.0 Amanamu page (updated 20 Dec 2026): 1.8 div profit a map at about 10 maps an hour (18 to 19 div an hour at that day\'s prices) from 20 maps that dropped 1 Omen of Light, 4 Omens of Abyssal Echoes, 6 Kulemak\'s Invitations and 1 Heart of the Well; raw currency not counted, so the guide calls it low. A small sample, not a long tracked session. Valued at today\'s poe.ninja divine price.' },
      trees: [ABYSS2_TREE, CORE2],
      guides: [video('Farm tons of divines with Abyss (1.0)', 'Path of Evening', '3hZmDkiFF2A'), video('Abyss league start farm (1.0)', 'DropGrifter', 'I1qG0_UDn-o'), FUB2_PROGRESS]
    },
    {
      id: 'p2-abyss-ulaman',
      name: 'Abyss Rogue Exiles (Ulaman)',
      mechanic: 'Abyss',
      effort: 4,
      build: 'strong',
      // the guide gives an hourly figure only; 10 maps an hour as on the Amanamu page (our guess)
      mapsPerHour: 10,
      perMap: [],
      startup: [],
      drops: [],
      // farmofexile (20 Dec 2026, 1.0): 20 to 22.5 div an hour profit for the whole farm (city
      // maps mixed with cheaper ones); the figure is after the guide's costs, so no cost here
      divPerMap: 2,
      loot: 'Omens from the duplicated rare at the end of each Abyssal Depth (one to three, nearly every time), coffers of raw currency and ancient Abyss currency, Rogue Exile drops',
      atlas: 'Balance of Power on Ulaman (conquestcapped pairs it with Strange Aversions for currency chests), every Rogue Exile node, more omen chance and Abyss effectiveness per pit (Lord of the Pit); Hilda as Atlas master with Ancient Inscriptions and Breeding Season. City biomes: Vaal first, then Faridun, then Ezomyte',
      prep: ['Bought tier 15 Waystones with eight mods and 30% or more monster rarity', 'Unforeseen Consequences plus three tablets of different kinds, each with +1 Rogue Exile (non-Abyss tablets with that mod are cheaper)', 'Ulaman\'s monsters duplicate and each copy drops its own loot, so the rare at the end of a Depth almost always drops an omen', 'Run cheaper maps between city maps: the hourly figure mixes both', 'No published 1.0 tree uses Ulaman yet: take the Abyss tree and set Balance of Power to Ulaman'],
      sources: [FOE2_ULAMAN, CC2_ABYSS, AOEAH2_10],
      basis: 'source',
      figures: { label: '1.0 guide figure', note: 'farmofexile\'s 1.0 Ulaman city page (updated 20 Dec 2026): about 20 div an hour profit for the whole farm at that day\'s prices (22.5 on its strategy list that evening, 13 predicted at first), spread over 10 maps an hour (our guess at the pace). It is after the guide\'s own costs (bought Waystones and tablets), so this row shows no setup cost; your own runs give the real one. AOEAH (18 Dec) and Sheepishly also pick Ulaman for Abyss omens.' },
      trees: [ABYSS2_TREE, CORE2],
      guides: [video('Ulaman is the best Abyss faction for omens (1.0)', 'Sheepishly', 'N6JVFDjMFWQ'), video('Farming Abyss properly, 20-30+ div/h claimed (1.0)', 'Redviles', 'WFi_nNA63wE')]
    },
    {
      id: 'p2-ritual-omens',
      name: 'Ritual omens + deferral',
      mechanic: 'Ritual',
      effort: 4,
      build: 'mid',
      // farmofexile (20 Dec 2026): 25.8 div an hour at 2.6 div a map, so about 10 maps an hour
      mapsPerHour: 10,
      perMap: [],
      startup: [],
      drops: [],
      // farmofexile (Warlug's 10-map sample, 1.0): 2.6 div profit a map after 12 chaos of
      // setup; this is the loot before that setup
      divPerMap: 3.15,
      costDivPerMap: 0.55,
      costNote: 'Head of the King share (about 0.2 div) + three Ritual tablets (about 0.1 div each) + a corrupted tier 16 Waystone',
      loot: 'Crafting omens: Whittling (about a quarter of the value), Sinistral and Dextral Annulment, Sanctification, Catalysing Exaltation; deferred favours that come back cheaper. The four Chaotic omens no longer drop in 1.0',
      atlas: 'Ritual tree (1.0): Reborn in Shadow first, then Bring Forth the Unseen and Royal Tithe; Traveller\'s Woe set to Tainted with Spreading Darkness; Invigorated Sacrifices on Favours; Patient Devotion makes deferring cheaper; skip Royal Lenience (conquestcapped, 13 Dec). Jado as Atlas master (Keen Appraisal optional)',
      prep: ['Head of the King (from An Audience with the King, or about 1.5 div to buy) lays out a six-map path; reroll it until it offers reduced reroll cost and more Tribute', 'Corrupted tier 16 Waystones with pack size: every extra monster is revived for more Tribute', 'Tablets: Freedom of Faith, one for cheaper deferring and rerolling, one for cheaper deferring plus omen chance', 'Take cheap items, defer the expensive ones so they come back cheaper'],
      sources: [FOE2_RITUAL, CC2_RITUAL, CC2_TIERS],
      basis: 'source',
      figures: { label: '1.0 guide sample', note: 'farmofexile\'s 1.0 Ritual page (Warlug\'s recorded 10-map sample, updated 20 Dec 2026): 2.6 div profit a map, 25.8 div an hour at that day\'s prices, after 12 chaos of setup a map. A small sample from a skilled player; omen prices move daily (Omen of Chance fell from about 19 div on day two to about 6.7 by 16 Dec). Valued at today\'s poe.ninja divine price.' },
      trees: [CORE2],
      guides: [video('Ritual currency farming for beginners (1.0)', 'Warlug', 'DQFTTmivoJA')]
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
      // Fubgun (via conquestcapped and AOEAH, 14-18 Dec): 20+ divines in 3-4 hours of chest
      // runs on day two, about 5.5 div an hour; split over our 10 maps an hour
      divPerMap: 0.55,
      loot: 'Currency chests (Divine Orbs, Alloys, Fluxes, runes), Remnants worth a Divine or more, Verisium; Expedition Logbooks (about 0.5 div each)',
      atlas: 'Fubgun\'s tree: Cultivate the Sea set to Water with Water Mastery (more contained currency), Double or Nothing option 2. Expedition tree (1.0): Expanding Territory, Sown Seeds and Strategic Advantage first, Double or Nothing once the build is done (conquestcapped, 13 Dec). Doryani is the only Atlas master worth taking (extra revive)',
      prep: ['Tier 15 Waystones, alch and go (Exalted Orbs for more rarity if you like): AOEAH says greater and perfect currency only drop at tier 15', 'Open the yellow currency chests and skip most Remnants: fight only those worth a Divine or more, never the 2 Exalt or 2 Chaos ones', 'Unlock Grand Expedition in Act 6 at the Ziggurat Refuge, then kill the five bosses for the Expedition points; no tablets needed'],
      sources: [CC2_EXPEDITION, CC2_TIERS, AOEAH2_10],
      basis: 'source',
      figures: { label: '1.0 creator estimate', note: 'Fubgun\'s day-two estimate of 20+ divines in 3-4 hours (reported by conquestcapped and AOEAH, 14-18 Dec 2026), spread over 10 maps an hour (our guess at the pace). Not a tracked session; still the only 1.0 figure on 20 Dec 2026 (his juicing guide is for a costlier, juiced setup, not this alch-and-go row). Valued at today\'s poe.ninja divine price.' },
      trees: [EXP2_FUB_TREE, EXP2_LOG_TREE],
      guides: [video('Full Expedition juicing, 1,000+ divines (1.0)', 'Fubgun', 'dhq32DLp5wM'), FUB2_PROGRESS, video('Expedition currency farm (1.0)', 'DEADRABB1T', 'XgC_zWCdiWc'), video('Grand Expedition, a Mageblood in 24 hours (1.0)', 'BawLoch', 'dZs5KQBRPo4'), video('First 50 divines, Expedition (1.0)', 'Moxsy', 'rhr1NCbrztQ')]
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
      noFigure: true,
      costDivPerMap: 0.1,
      costNote: 'Breach Tablets (10 uses each)',
      loot: 'Hiveblood (Hemorrh) for the Genesis Tree, catalysts, Genesis Tree rings, belts and amulets (1.0: Lament, Portent, Absent and Corona amulets no longer always come out Normal)',
      atlas: 'Breach tree (1.0): Breeding Program, Shape the Chains on Rare monsters and Tear Open the Rift within the first 12 points, then Frantic Invasion, Swelling Hives, Provoke the Swarm; skip Reactive Hiveseeding (conquestcapped, 12-13 Dec)',
      prep: ['Breach Tablets go in with the Waystone: 1 slot for 0-2 Waystone mods, 2 for 3-5, 3 for 6 or more; don\'t use them in Stronghold maps (Unstable Breaches may not spawn by a Hive)', 'Party play is faster: everyone gets Hemorrh and only the host needs the Atlas and the Breach quest. 1.0 needs about 15-16 maps to cap Hemorrh, twice 0.5', 'Feed the Genesis Tree for catalysts early, amulets (ilvl 75+ Womb Gifts) and belts; sell rings, belts and amulets', 'No 1.0 profit figure from any guide yet: run 10 maps with Start run to get your own'],
      sources: [CC2_BREACH, CC2_ATLAS, AOEAH2_GENESIS, AOEAH2_10, CC2_TIERS],
      basis: 'guess',
      figures: { label: NO_FIGURE, note: 'No guide had a 1.0 Breach figure on 20 Dec 2026: conquestcapped says there are no reliable 1.0 numbers yet, AOEAH (updated 18 Dec) gives only item prices, and the only logged session (Empyriangaming, 50 maps, about 26 div an hour) is from 0.5. Two 1.0 videos claim 100+ and 300 div a day without saying how many hours. So this row shows no profit rather than the old 0.5 number.' },
      trees: [BREACH2_TREE, CORE2],
      guides: [video('300 divines in one day with Breach (1.0)', 'SaVeQ', 'vey9jK_x7FQ'), video('100+ divines a day with Breach (1.0)', 'Allie', 'SZzI6LFl0_w'), video('Breach guide (1.0)', 'SaVeQ', '41u9rbDpe4A')]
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
      noFigure: true,
      loot: 'Simulacrum Splinters (1.0: they drop during the encounter, not held back to the end; 300 open a Simulacrum, worth about 8 div on 13 Dec), distilled emotions (Concentrated Liquid Isolation about 4-8 div), Liquid Emotions',
      atlas: 'Delirium tree (1.0, about 16 points): "You can\'t scare me anymore!", "Is this about me... or you?" (needed for Splinters) and "I see your true nature now!" first, then "Recurring Nightmares" set to Always the Same (+4 maps of fog); Grand Mirror Chance nodes after. Points: 1 per Willow Delirium map boss, 3 per Tangmazu kill (conquestcapped, 13 Dec)',
      prep: ['Splinters need level 75+ maps; push the fog bank to 200% before your best Waystones', 'Rush the Delirium fog on travel maps; one Delirium Tablet beside other tablets', 'Sell Simulacrum Splinters in bulk or run Simulacrum (300 splinters)', 'No 1.0 profit figure from any guide yet: run 10 maps with Start run to get your own'],
      sources: [CC2_DELIRIUM, CC2_TIERS, RB2],
      basis: 'guess',
      figures: { label: NO_FIGURE, note: 'No guide had a 1.0 Delirium figure on 20 Dec 2026: conquestcapped\'s 1.0 page (13 Dec) gives no profit or splinters per map, and the figures elsewhere are from 0.5. So this row shows no profit rather than the old 0.5 number. Prices: 300 Simulacrum Splinters about 8 div (conquestcapped, 13 Dec), Concentrated Liquid Isolation about 8.3 div (RankedBoost, 16 Dec).' },
      trees: [CORE2]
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
      noFigure: true,
      loot: 'Crisis Fragments (Citadel bosses, open the Arbiter of Ash; a set of three about 3.6 div on 13 Dec), Origin Spark and Origin Cradle (Patriarch and Matriarch Halls, open the Arbiter of Divinity), Lineage Supports, boss uniques',
      atlas: 'No separate boss tree in 1.0: core nodes Eons of Domination, Serle\'s Legacy, Matriarch\'s Power, Overlord\'s Influence and Overlord\'s Domain, Fabled Showdown and Lord of the Runes (conquestcapped, 13 Dec). Doryani as Atlas master reveals a nearby Citadel, Jado raises Lineage Support drops',
      prep: ['Waystones with high waystone drop chance (1.0: the tablet "Waystones found" mod no longer raises fragment drops, the waystone\'s own mod does)', 'Several boss maps end on one death; held castles and commanders help reach boss maps', 'Since 1.0.0b the Arbiter of Ash and Arbiter of Divinity give Atlas points on every kill; farmofexile\'s 1.0 model has the Arbiter of Ash losing currency for most players', 'No 1.0 profit figure for Citadel and Hall rushing yet: run 10 maps with Start run to get your own'],
      sources: [CC2_BOSS, CC2_ATLAS, CC2_TIERS, FOE2_KULEMAK],
      basis: 'guess',
      figures: { label: NO_FIGURE, note: 'No guide had a 1.0 figure for Citadel and Hall boss rushing on 20 Dec 2026, so this row shows no profit rather than our old placeholder. Related 1.0 figures for other boss loops: farmofexile models Vessel of Kulemak (Empowered) at about 9.4 div an hour from a 100-run sample, and a video claims 40+ div an hour rushing the Abyss boss for Heart of the Well.' },
      trees: [CORE2],
      guides: [video('Full Atlas farming strategy (1.0)', 'ronarray', 'fyya0-rJvsE'), video('1.0 Atlas tree: best farm nodes and masters', 'ronarray', 'Pn2Xbouuyz4'), video('Heart of the Well boss rush, 40+ div/h claimed (1.0)', 'Yangmal', 'xPL_jYHoOno')]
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
      noFigure: true,
      loot: 'Castle treasuries (gold, rare items, Forgemarks and Sanguar reforging currency), Hunting Grounds maps with richer modifiers, your faction\'s item rarity from held castles, commander loot (no gold)',
      atlas: 'Finish the endgame story (three castles and Sevira), then hold castles: each raises item rarity for the faction and opens its Hunting Grounds. Send commanders down cheap Waystone queues with tablets for the loot you want. Faction: Maraketh for profit (Trading Posts), Ezomyte cheapest to finish (conquestcapped, 13 Dec)',
      prep: ['1.0.0c: endgame troop gold halved and each mission ends with a gold cache for the map owner; since 1.0.0c hotfix 5 (18 Dec) endgame enemy armies have at least 1800 power', 'Mark of Silas on an enemy castle first drains its garrison; a castle your faction retakes resets its Hunting Grounds', 'Keep the castle producing troops: commanders and battles use them up', 'No 1.0 profit figure from any guide yet: run 10 maps with Start run to get your own'],
      sources: [META2, CC2_FACTION, PGG2_ARMY, VAULT2, CC2_TIERS],
      basis: 'guess',
      figures: { label: NO_FIGURE, note: 'No guide had a figure for castle farming on 20 Dec 2026: conquestcapped leaves castles unrated, one creator rates castles, treasuries and commanders A tier, and one 1.0 video reports 6 div from a single castle. So this row shows no profit rather than our old placeholder.' },
      trees: [CORE2],
      guides: [video('6 divines from one castle (1.0)', 'Fridgely', 'H8hPlTjj3tc')]
    }
  ]
}

export function strategyTable (game: Game): StrategyTable {
  return game === 'poe2' ? POE2 : POE1
}
