// Deathloom fork (Advisor: mechanic drops, 3 Dec 2026): for every league mechanic,
// what it drops, how to get it and what it's worth today, so a player can review
// mechanics by the currency they make. Asked by Sigzel ("strategies can give cards,
// but we don't know the names").
//   drops = items named here + the top of a whole poe.ninja list (fossils, oils…)
//   cards = PoE1 divination cards that only drop from that mechanic. Drop sources:
//           PoE Wiki (poewiki.net, cargo table items: drop_areas / drop_monsters /
//           drop_text, read 3 Dec 2026), checked by hand; only cards whose source is
//           clearly the mechanic are kept. Global cards (drop anywhere) are left out.
// Values come live from poe.ninja (prices only). PoE2 has no divination cards.
// Each drop and card also shows the wiki's own drop source when it has one (wiki data
// refreshed daily by the app, see price-check/drop-info/wiki-content.ts).
// Pure logic, unit-tested in tests/mechanic-drops.test.mjs.
import type { Game } from '@ipc/game'
import { priceOf, type PriceLookup } from '../content-value/content-value'
import { itemKindByName, itemKindOf, type ItemKind } from '../content-value/item-kind'
import { wikiSourceOf, type WikiSources } from '../price-check/drop-info/wiki-content'

export interface MechanicDrop { name: string, how: string }
export interface MechanicNinja { type: string, top: number, how: string }

export interface MechanicDef {
  id: string
  name: string
  // how to get the mechanic on the atlas / in maps
  howTo: string
  // Content value entry with the full list (same id as its ContentDef)
  contentId?: string
  // Advisor strategy table rows of this mechanic (StrategyDef.mechanic)
  mechanic?: string
  drops: MechanicDrop[]
  ninja?: MechanicNinja[]
  cards?: MechanicDrop[]
}

export const WIKI_CARDS = 'https://www.poewiki.net/wiki/Divination_card'
export const CARDS_UPDATED = '2026-12-03'

const SPIRIT = 'Spirit Beasts (red beasts with a ghost aura) while the Bestiary mechanic is on the map'

const POE1: MechanicDef[] = [
  {
    id: 'abyss',
    contentId: 'abyss',
    name: 'Abyss',
    howTo: 'Abyss cracks open on the map (Abyss atlas passives, Abyss scarabs). Follow the crack and kill what climbs out; the end can open Abyssal Depths (a side area with a lich boss) or a Stygian Spire.',
    drops: [
      { name: 'Darkness Enthroned', how: 'Abyss unique belt: Abyssal Troves and Abyss monsters' },
      { name: 'Bubonic Trail', how: 'Abyss unique boots: Abyss monsters, Abyssal Depths' },
      { name: "Tecrod's Gaze", how: 'Abyss unique helmet: Abyss monsters, Abyssal Depths' },
      { name: "Ulaman's Gaze", how: 'Abyss unique helmet: Abyss monsters, Abyssal Depths' },
      { name: 'Hale Negator', how: 'Abyss unique jewel: Abyss monsters' },
      { name: 'Lightpoacher', how: 'Abyss lich (Abyssal Depths, Stygian Spire)' },
      { name: 'Shroud of the Lightless', how: 'Abyss lich (Abyssal Depths, Stygian Spire)' },
      { name: 'Command of the Pit', how: 'Abyss unique ring: Abyss monsters' }
    ],
    cards: [
      { name: 'Alone in the Darkness', how: 'Abyssal Trove or Stygian Spire' },
      { name: 'Misery in Darkness', how: 'Abyss encounters' }
    ]
  },
  {
    id: 'blight',
    name: 'Blight',
    mechanic: 'Blight',
    contentId: 'blight',
    howTo: 'Blight encounters in maps (Blight atlas passives, Blight scarabs) or Blighted / Blight-ravaged maps. Build towers, defend the pump; chests at the end of each lane drop oils.',
    drops: [],
    ninja: [{ type: 'Oil', top: 6, how: 'Blight lane chests and Blighted map rewards' }]
  },
  {
    id: 'breach',
    name: 'Breach',
    contentId: 'breach',
    howTo: 'Breaches open on the map (Breach atlas passives, Breach scarabs). Kill monsters while the circle grows for splinters; 100 splinters make a Breachstone that opens the Breach Lord fight.',
    drops: [
      { name: "Chayula's Breachstone", how: '100 Splinter of Chayula' },
      { name: "Xoph's Breachstone", how: '100 Splinter of Xoph' },
      { name: "Uul-Netol's Breachstone", how: '100 Splinter of Uul-Netol' },
      { name: "Esh's Breachstone", how: '100 Splinter of Esh' },
      { name: "Tul's Breachstone", how: '100 Splinter of Tul' },
      { name: 'Blessing of Chayula', how: 'Chayula in his Breachstone' }
    ],
    cards: [
      { name: 'Something Dark', how: 'It That Was Tul and It That Was Esh in a Hive Colony' },
      { name: 'The Escape', how: 'It That Was Tul and It That Was Esh in a Hive Colony' },
      { name: 'The Chosen', how: 'Hiveborn monsters in Breach encounters (Breach Hive, Unstable Breach, Hive Fortress)' },
      { name: 'The Realm', how: 'Hiveborn monsters' },
      { name: 'The Undisputed', how: 'the wild Breach boss' }
    ]
  },
  {
    id: 'delirium',
    name: 'Delirium',
    mechanic: 'Delirium',
    contentId: 'delirium',
    howTo: 'Walk into the Delirium Mirror at the start of a map (Delirium atlas passives) or add Delirium Orbs. Fog gives rewards per layer; splinters make Simulacrum (a wave arena).',
    drops: [
      { name: 'Simulacrum', how: '300 Simulacrum Splinters (Delirium monsters)' },
      { name: 'Voices', how: 'Delirium reward (jewellery / unique) and Simulacrum' },
      { name: 'Megalomaniac', how: 'Delirium reward and Simulacrum' },
      { name: 'Split Personality', how: 'Delirium reward and Simulacrum' }
    ],
    ninja: [{ type: 'DeliriumOrb', top: 4, how: 'Delirium currency rewards and Simulacrum' }],
    cards: [
      { name: 'Darker Half', how: 'currency rewards of Delirium in maps (Mirror or Delirium Orbs) and in Simulacrum' },
      { name: 'The Insane Cat', how: 'Omniphobia and Kosis in maps with Delirium' }
    ]
  },
  {
    id: 'delve',
    contentId: 'delve',
    name: 'Delve',
    howTo: 'Niko\'s Voltaxic Sulphite on the map (Delve atlas passives) fuels the Azurite Mine. Push depth for fossil and resonator walls, hidden chests and city bosses.',
    drops: [],
    ninja: [
      { type: 'Fossil', top: 6, how: 'fossil walls and chests in the Azurite Mine' },
      { type: 'Resonator', top: 2, how: 'resonator chests in the Azurite Mine' }
    ],
    cards: [
      { name: 'Dark Temptation', how: 'hidden chests in the Azurite Mine' },
      { name: "Gemcutter's Mercy", how: 'gem chests in the Azurite Mine' },
      { name: 'Remembrance', how: 'jewellery chests in Primeval Ruins, Abyssal City and Vaal Outpost (Delve)' },
      { name: 'Desecrated Virtue', how: 'the Vaal city boss in the Azurite Mine' },
      { name: 'Luminous Trove', how: 'the Azurite Mine' },
      { name: 'Dark Dreams', how: 'the Rogue Exile in the Azurite Mine' },
      { name: 'The Bones', how: 'the Rogue Exile in the Azurite Mine' }
    ]
  },
  {
    id: 'essence',
    name: 'Essence',
    mechanic: 'Essence',
    contentId: 'essence',
    howTo: 'Monsters trapped in crystals (Essence atlas passives, Essence scarabs). Kill them for essences; a Remnant of Corruption on them can upgrade the essences.',
    drops: [],
    ninja: [{ type: 'Essence', top: 6, how: 'essence monsters (corrupt with a Remnant for the special ones)' }]
  },
  {
    id: 'expedition',
    name: 'Expedition',
    contentId: 'expedition',
    howTo: 'Expedition remnants and chests on the map (Expedition atlas passives); place explosives, kill the monsters. Logbooks open a boss area; trade artifacts at the Expedition vendors.',
    drops: [{ name: 'Exotic Coinage', how: 'Expedition chests and monsters (rerolls Tujen)' }],
    ninja: [{ type: 'Artifact', top: 4, how: 'Expedition chests and monsters (vendor currency)' }],
    cards: [{ name: 'Altered Perception', how: 'Olroth, the Expedition Logbook boss' }]
  },
  {
    id: 'harbinger',
    name: 'Harbinger',
    howTo: 'Harbingers spawn in maps (Harbinger atlas passives, Harbinger scarabs); kill the Harbinger after its minions for currency shards.',
    drops: [
      { name: 'Mirror Shard', how: 'Harbingers (very rare; 20 make a Mirror of Kalandra)' },
      { name: 'Annulment Shard', how: 'Harbingers (20 make an Orb of Annulment)' },
      { name: 'Fracturing Shard', how: 'Harbingers (20 make a Fracturing Orb)' },
      { name: 'Exalted Shard', how: 'Harbingers (20 make an Exalted Orb)' },
      { name: "Harbinger's Orb", how: 'Harbingers (shards)' },
      { name: 'Ancient Orb', how: 'Harbingers (shards)' }
    ]
  },
  {
    id: 'harvest',
    name: 'Harvest',
    mechanic: 'Harvest',
    contentId: 'harvest',
    howTo: 'Portal to the Sacred Grove (Harvest atlas passives). Grow and kill the seed monsters for Crystallised Lifeforce; Oshabi can appear at the end.',
    drops: [
      { name: 'Sacred Crystallised Lifeforce', how: 'Harvest monsters (rare)' },
      { name: 'Vivid Crystallised Lifeforce', how: 'Harvest yellow plots' },
      { name: 'Primal Crystallised Lifeforce', how: 'Harvest blue plots' },
      { name: 'Wild Crystallised Lifeforce', how: 'Harvest purple plots' }
    ],
    cards: [{ name: 'The Aspirant', how: 'Oshabi in the Sacred Grove' }]
  },
  {
    id: 'heist',
    name: 'Heist',
    contentId: 'heist',
    howTo: 'Contracts and Blueprints from maps, run from the Rogue Harbour. Reward chests on the way and at the end; Rogue\'s Markers pay for contracts.',
    drops: [{ name: "Rogue's Marker", how: 'Heist monsters and chests (contract currency)' }],
    cards: [
      { name: 'Eternal Bonds', how: 'reward chests in Heist Contracts and Blueprints' },
      { name: 'The Astromancer', how: 'Heist mini bosses' }
    ]
  },
  {
    id: 'incursion',
    contentId: 'incursion',
    name: 'Incursion',
    mechanic: 'Incursion',
    howTo: 'Alva in maps (Incursion atlas passives); each Incursion changes rooms in the Temple of Atzoatl. Open the Temple when it is ready and run it for the rooms you built.',
    drops: [],
    ninja: [{ type: 'Vial', top: 4, how: 'Temple of Atzoatl (Vaal vessels and rooms), used at the Altar of Corruption' }],
    cards: [
      { name: 'Chasing Risk', how: 'Atziri in the Temple of Atzoatl' },
      { name: 'Duality', how: 'Architects in the Temple of Atzoatl or in Incursions' },
      { name: "Akil's Prophecy", how: 'the time-limited Incursion after killing an Architect' },
      { name: 'Fateful Meeting', how: 'the Vaal Flesh Merchant (sometimes in Incursions with an Incursion Thread)' },
      { name: 'The Price of Loyalty', how: 'an Incursion Architect' },
      { name: 'History', how: 'the Temple of Atzoatl' },
      { name: 'The Hive of Knowledge', how: 'the Temple of Atzoatl' },
      { name: 'The Seeker', how: 'the Temple of Atzoatl' },
      { name: 'The Sacrifice', how: 'the Temple of Atzoatl' }
    ]
  },
  {
    id: 'legion',
    name: 'Legion',
    mechanic: 'Legion',
    contentId: 'legion',
    howTo: 'Legion monoliths in maps (Legion atlas passives). Break the frozen army for splinters; 100 make an Emblem, and 2+ different Emblems open a Domain whose Generals drop Timeless Jewels.',
    drops: [
      { name: 'Timeless Eternal Emblem', how: '100 Timeless Eternal Empire Splinters combine into one' },
      { name: 'Glorious Vanity', how: 'Vaal General (Timeless Vaal Emblem domain)' },
      { name: 'Lethal Pride', how: 'Karui General (Timeless Karui Emblem domain)' },
      { name: 'Militant Faith', how: 'Templar General (Timeless Templar Emblem domain)' },
      { name: 'Elegant Hubris', how: 'Eternal General (Timeless Eternal Emblem domain)' },
      { name: 'Brutal Restraint', how: 'Maraketh General (Timeless Maraketh Emblem domain)' }
    ]
  },
  {
    id: 'ritual',
    name: 'Ritual',
    contentId: 'ritual',
    howTo: 'Ritual altars in maps (Ritual atlas passives). Do every altar, then spend the tribute at the last one; defer rewards to see them again cheaper.',
    drops: [],
    ninja: [{ type: 'Omen', top: 6, how: 'Ritual rewards (buy them with tribute)' }]
  },
  {
    id: 'ultimatum',
    name: 'Ultimatum',
    mechanic: 'Ultimatum',
    contentId: 'ultimatum',
    howTo: 'Ultimatum encounters in maps (Ultimatum atlas passives). Survive the rounds for the reward; Inscribed Ultimatums trade an item you sacrifice for a set reward.',
    drops: [{ name: 'Inscribed Ultimatum', how: 'Ultimatum encounters (see Content value for each reward)' }]
  },
  {
    id: 'betrayal',
    name: 'Betrayal',
    contentId: 'betrayal',
    howTo: 'Jun\'s Immortal Syndicate in maps (Betrayal atlas passives). Fight members, build Research safehouses; Catarina\'s Mastermind fight at the end.',
    drops: [{ name: 'Veiled Chaos Orb', how: 'Syndicate members and safehouses' }],
    cards: [
      { name: 'The Fool', how: 'any Immortal Syndicate member' },
      { name: "Prometheus' Armoury", how: 'Haku, Warmaster (any zone, any division)' },
      { name: "Keeper's Corruption", how: 'Catarina, Master of Undeath' },
      { name: 'Broken Truce', how: 'a Syndicate member (Thane Jorgin)' },
      { name: "Nook's Crown", how: 'Syndicate members' },
      { name: 'The Eye of Terror', how: 'Syndicate members' },
      { name: 'The Finishing Touch', how: 'Syndicate members' }
    ]
  },
  {
    id: 'bestiary',
    name: 'Bestiary',
    contentId: 'bestiary',
    howTo: 'Einhar in maps (Bestiary atlas passives, Bestiary scarabs). Capture red beasts with nets and sell them as beasts on trade.',
    drops: [],
    ninja: [{ type: 'Beast', top: 6, how: 'captured with Einhar in maps (sold as beasts)' }],
    cards: [
      { name: "Hunter's Reward", how: SPIRIT },
      { name: 'Silence and Frost', how: SPIRIT }
    ]
  },
  {
    id: 'strongbox',
    contentId: 'strongbox',
    name: 'Strongboxes',
    howTo: 'Strongboxes in maps (Ambush atlas passives, strongbox scarabs). Open them for their kind of loot; special kinds below drop their own cards.',
    drops: [],
    cards: [
      { name: 'The Risk', how: "Diviner's Strongbox" },
      { name: 'The Celestial Stone', how: "Jeweller's Strongbox" },
      { name: 'Hubris', how: "Jeweller's Strongbox" },
      { name: 'Divine Justice', how: "Armourer's Strongbox" },
      { name: 'The Body', how: "Armourer's Strongbox" },
      { name: 'The Dreamland', how: "Cartographer's Strongbox" },
      { name: 'The Gemcutter', how: "Gemcutter's Strongbox" },
      { name: 'The Heroic Shot', how: "Arcanist's Strongbox" },
      { name: 'The Master Artisan', how: "Artisan's Strongbox" }
    ]
  },
  {
    id: 'beyond',
    name: 'Beyond',
    howTo: 'Beyond on the map (Beyond atlas passives, Beyond scarabs): kill packs near each other to open portals of demons; unique Beyond bosses can come out.',
    drops: [],
    cards: [
      { name: 'The Calling', how: 'Beyond demons' },
      { name: 'Beauty Through Death', how: 'unique Beyond bosses' }
    ]
  },
  {
    id: 'rogue-exiles',
    name: 'Rogue Exiles',
    howTo: 'Rogue Exiles in maps (Rogue Exile atlas passives, scarabs). Exile packs that hunt you; each drops its own items.',
    drops: [],
    cards: [
      { name: "Anarchy's Price", how: 'Rogue Exiles' },
      { name: 'The Valkyrie', how: 'female Rogue Exiles' },
      { name: 'Deathly Designs', how: 'Rogue Exiles' },
      { name: 'The Jester', how: 'Rogue Exiles' },
      { name: 'The Magma Crab', how: 'Rogue Exiles' }
    ]
  },
  {
    id: 'labyrinth',
    name: 'Labyrinth',
    howTo: "Run the Eternal Labyrinth (Uber Lab) with an Offering to the Goddess; Izaro's Treasure and the darkshrines are the rewards.",
    drops: [
      { name: 'Offering to the Goddess', how: 'the key to the Eternal Labyrinth (maps)' },
      { name: 'Tribute to the Goddess', how: 'enchanted Offering (Labyrinth)' },
      { name: 'Gift to the Goddess', how: 'enchanted Offering (Labyrinth)' },
      { name: 'Dedication to the Goddess', how: 'enchanted Offering (Labyrinth)' }
    ],
    cards: [
      { name: "The Wolf's Legacy", how: "Izaro's Treasure, Labyrinth Troves or Silver Key caches (Merciless, Eternal, Enriched)" },
      { name: 'The Long Con', how: "Izaro's Treasure in the Eternal (and Enriched Eternal) Labyrinth" },
      { name: 'The Risk', how: "Izaro's Treasure in the endgame Labyrinth" },
      { name: 'The Blessing of Moosh', how: 'darkshrines in the Lord\'s Labyrinth (Merciless, Eternal, Enriched)' },
      { name: 'The Shortcut', how: 'Labyrinth Trial areas of level 80+' },
      { name: 'The White Knight', how: 'endgame Labyrinth Trials' }
    ]
  }
]

// PoE2: no divination cards; drops from the poe.ninja lists of each mechanic
const POE2: MechanicDef[] = [
  {
    id: 'abyss',
    contentId: 'abyss',
    name: 'Abyss',
    howTo: 'Abyss cracks in maps (Abyss atlas passives, Abyss tablets). Follow the crack and kill what climbs out; Abyssal bones drop for Abyssal crafting.',
    drops: [],
    ninja: [{ type: 'Abyss', top: 6, how: 'Abyss monsters and Abyssal Depths' }]
  },
  {
    id: 'breach',
    name: 'Breach',
    contentId: 'breach',
    howTo: 'Breaches in maps (Breach atlas passives, Breach tablets). Kill monsters while the circle grows; splinters make a Breachstone, Breach Hands drop catalysts.',
    drops: [{ name: 'Breachstone', how: '300 Breach Splinters' }],
    ninja: [{ type: 'Breach', top: 6, how: 'Breach monsters and Breach Hands' }]
  },
  {
    id: 'delirium',
    name: 'Delirium',
    contentId: 'delirium',
    howTo: 'Delirium Mirror in maps (Delirium atlas passives, Delirium tablets). Fog layers give rewards; splinters make Simulacrum.',
    drops: [{ name: 'Simulacrum', how: '300 Simulacrum Splinters' }],
    ninja: [{ type: 'Delirium', top: 6, how: 'Distilled emotions from Delirium monsters and Simulacrum' }]
  },
  {
    id: 'essence',
    name: 'Essence',
    contentId: 'essence',
    howTo: 'Monsters trapped in crystals in maps; kill them for essences.',
    drops: [],
    ninja: [{ type: 'Essences', top: 6, how: 'essence monsters' }]
  },
  {
    id: 'expedition',
    name: 'Expedition',
    contentId: 'expedition',
    howTo: 'Expedition remnants and chests in maps (Expedition tablets). Place explosives, kill the monsters; artifacts and logbooks are traded or run.',
    drops: [],
    ninja: [{ type: 'Expedition', top: 6, how: 'Expedition chests and monsters' }]
  },
  {
    id: 'ritual',
    name: 'Ritual',
    contentId: 'ritual',
    howTo: 'Ritual altars in maps (Ritual atlas passives, Ritual tablets). Spend tribute on the rewards; Omens are the valuable ones.',
    drops: [],
    ninja: [{ type: 'Ritual', top: 6, how: 'Ritual rewards (buy them with tribute)' }]
  },
  {
    id: 'socketables',
    name: 'Runes, Soul Cores and Idols',
    contentId: 'socketables',
    howTo: 'Socketables drop in maps and the campaign like currency; socket them in gear for a bonus, or sell them on the Currency Exchange.',
    drops: [],
    ninja: [
      { type: 'Runes', top: 3, how: 'drops in maps and the campaign' },
      { type: 'SoulCores', top: 3, how: 'drops in maps' },
      { type: 'Idols', top: 3, how: 'drops in maps' }
    ]
  },
  {
    id: 'tablets',
    name: 'Precursor Tablets',
    contentId: 'tablets',
    howTo: 'Precursor Tablets drop in Waystone maps; use them in Towers on the atlas to add modifiers to the maps around them. The unique ones sell best.',
    drops: [],
    ninja: [{ type: 'UniqueTablets', top: 6, how: 'drops in Waystone maps' }]
  },
  // Deathloom fork (13 Dec 2026): for the Advisor's PoE2 1.0 Boss rush row
  {
    id: 'bosses',
    name: 'Bosses',
    howTo: 'Map bosses in Citadels and the Patriarch and Matriarch Halls drop the fragments that open the Arbiters (Crisis Fragments for the Arbiter of Ash, Origin Spark and Origin Cradle for the Arbiter of Divinity). Waystone drop chance on the Waystone itself raises fragment drops; the tablet "Waystones found" modifier no longer does (1.0).',
    drops: [],
    ninja: [
      { type: 'Fragments', top: 6, how: 'map bosses and Arbiters' },
      { type: 'LineageSupportGems', top: 3, how: 'pinnacle bosses, anomaly maps and global drops' }
    ]
  },
  // Deathloom fork (17 Dec 2026): for the Advisor's PoE2 Castle maps + commanders row.
  // Names from the game's Conquerors tables and the 1.0.0c renames; priced by name when
  // poe.ninja lists them, shown unpriced otherwise
  {
    id: 'conquerors',
    name: 'Conquerors',
    contentId: 'conquerors',
    howTo: 'Castle treasuries and Conquerors battles drop gold, rare items and the league\'s crafting currency; held castles add item rarity for your faction and open Hunting Grounds maps. More in Reference → League → Conquerors → Guides.',
    drops: [
      { name: 'Perfect Forgemark', how: 'castle treasuries and battles' },
      { name: 'Greater Forgemark', how: 'castle treasuries and battles' },
      { name: 'Forgemark', how: 'castle treasuries and battles' },
      { name: 'Sanguar Resin', how: 'castle treasuries (was Crimson Copper)' },
      { name: 'Sanguar Thread', how: 'castle treasuries (was Crimson Leather)' },
      { name: 'Sanguar Oil', how: 'castle treasuries (was Crimson Silver)' }
    ],
    ninja: [{ type: 'Forgemarks', top: 6, how: 'castle treasuries and Conquerors battles' }]
  },
  {
    id: 'sekhemas',
    name: 'Trial of the Sekhemas',
    contentId: 'sekhemas',
    howTo: 'Run the Trial of the Sekhemas with a Barya; relics come from the Trial and only work inside it.',
    drops: [],
    ninja: [{ type: 'UniqueSanctumRelics', top: 6, how: 'Trial of the Sekhemas rewards' }]
  }
]

export function mechanicTable (game: Game): MechanicDef[] {
  return game === 'poe2' ? POE2 : POE1
}

export interface PricedDrop {
  name: string
  how: string
  // chaos (PoE2: exalted); null = no poe.ninja price
  value: number | null
  url?: string
  card: boolean
  // item type chip (same tags as Content value)
  kind: ItemKind
  // where it drops, by the community wiki (restricted drops only)
  wiki?: string
}

export interface MechanicRow {
  def: MechanicDef
  drops: PricedDrop[]
  cards: PricedDrop[]
  // most valuable drop or card (null: nothing priced)
  best: PricedDrop | null
}

const byValue = (a: PricedDrop, b: PricedDrop) =>
  a.value == null && b.value == null ? a.name.localeCompare(b.name)
    : a.value == null ? 1 : b.value == null ? -1 : b.value - a.value

function priced (list: MechanicDrop[], items: readonly PriceLookup[], card: boolean, wiki: WikiSources | null): PricedDrop[] {
  return list.map(d => {
    const p = priceOf(d.name, items)
    const w = wikiSourceOf(wiki, d.name)
    return { name: d.name, how: d.how, value: p?.chaos ?? null, url: p?.url, card, kind: card ? 'card' : p ? itemKindOf(p) : itemKindByName(d.name), ...(w ? { wiki: w } : {}) }
  })
}

// the top N of one poe.ninja list (each name once, cheapest line = plain drop)
export function ninjaTop (spec: MechanicNinja, items: readonly PriceLookup[]): PricedDrop[] {
  const best = new Map<string, PriceLookup>()
  for (const it of items) {
    if (it.type !== spec.type) continue
    const prev = best.get(it.name)
    if (!prev || it.chaos < prev.chaos) best.set(it.name, it)
  }
  return [...best.values()]
    .sort((a, b) => b.chaos - a.chaos)
    .slice(0, spec.top)
    .map(it => ({ name: it.name, how: spec.how, value: it.chaos, url: it.url, card: false, kind: itemKindOf(it) }))
}

export function mechanicRow (def: MechanicDef, items: readonly PriceLookup[], wiki: WikiSources | null = null): MechanicRow {
  const seen = new Set<string>()
  const drops = [...priced(def.drops, items, false, wiki), ...(def.ninja ?? []).flatMap(s => ninjaTop(s, items))]
    .filter(d => {
      if (seen.has(d.name)) return false
      seen.add(d.name)
      return true
    })
    .sort(byValue)
  const cards = priced(def.cards ?? [], items, true, wiki).sort(byValue)
  const best = [...drops, ...cards].filter(d => d.value != null).sort(byValue)[0] ?? null
  return { def, drops, cards, best }
}

// every mechanic, the one with the most valuable drop first (nothing priced: last, by name)
export function mechanicRows (defs: readonly MechanicDef[], items: readonly PriceLookup[], wiki: WikiSources | null = null): MechanicRow[] {
  return defs.map(d => mechanicRow(d, items, wiki)).sort((a, b) => {
    const va = a.best?.value ?? null
    const vb = b.best?.value ?? null
    if (va == null && vb == null) return a.def.name.localeCompare(b.def.name)
    if (va == null) return 1
    if (vb == null) return -1
    return vb - va
  })
}

// the mechanic of an Advisor strategy (StrategyDef.mechanic → MechanicDef)
export function mechanicFor (defs: readonly MechanicDef[], mechanic: string): MechanicDef | null {
  const k = mechanic.trim().toLowerCase()
  return defs.find(d => (d.mechanic ?? d.name).toLowerCase() === k) ?? null
}
