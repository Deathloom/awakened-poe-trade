// Deathloom fork (Strategy advisor, 3 Dec 2026): the curated farming strategy table,
// one list per game, hand-written from public guides (sources per row). Re-check once
// per league: Threads, nodes and drop rates change. Item names are the poe.ninja /
// exchange names so setup and drops are priced live; `divPerMap` is loot a guide only
// gives as a total (valued at today's divine price). `basis`: 'source' = the numbers
// come from the linked guide; 'guess' = our own rough estimate, no guide gave numbers.
// The player's own runs replace these numbers after 10 maps (strategy-advisor.ts).
import type { Game } from '@ipc/game'

export interface StrategyItem { name: string, qty: number }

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
  loot: string
  atlas: string
  prep: string[]
  sources: string[]
  basis: 'source' | 'guess'
}

export interface StrategyTable {
  league: string
  updated: string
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
      basis: 'source'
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
      basis: 'source'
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
      basis: 'source'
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
      basis: 'source'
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
      basis: 'guess'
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
      basis: 'guess'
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
      basis: 'guess'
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
      basis: 'guess'
    }
  ]
}

// PoE2: filled after the 11 Dec league start when poe.ninja has prices. Until then the
// advisor shows the player's own strategies (10+ maps) only.
const POE2: StrategyTable = {
  league: 'PoE2 (from 11 Dec)',
  updated: '2026-12-03',
  strategies: []
}

export function strategyTable (game: Game): StrategyTable {
  return game === 'poe2' ? POE2 : POE1
}
