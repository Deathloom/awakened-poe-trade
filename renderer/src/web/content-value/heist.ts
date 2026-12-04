// Deathloom fork (Content value wave 2, 3 Dec 2026): Heist (PoE1 only; PoE2 has no Heist).
// Contracts and Blueprints have no poe.ninja price, so this list prices what they give:
// Rogue's Markers, the Grand Heist curio rewards (replica uniques from poe.ninja's unique
// lists, Experimented base types, the rare curio uniques) and Heist currency.
// Curio rooms and rewards: poedb Blueprints / Curio Display (read 3 Dec 2026).
// Experimented bases: poedb Experimented base type (40 bases, read 3 Dec 2026).
// Pure data, checked in tests/content-value.test.mjs.
import type { ContentDef, ContentRow } from './content-value'

const POEDB_BLUEPRINTS = 'https://poedb.tw/us/Blueprints'
const POEDB_CURIO = 'https://poedb.tw/us/Curio_Display'
const POEDB_EXPERIMENTED = 'https://poedb.tw/us/Experimented_base_type'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')

// [base, class]: only in the final curio of Laboratory / Prohibited Library / Tunnels Blueprints
const EXPERIMENTED: Array<[string, string]> = [
  ['Cogwork Ring', 'ring'], ['Geodesic Ring', 'ring'],
  ['Astrolabe Amulet', 'amulet'], ['Simplex Amulet', 'amulet'],
  ['Micro-Distillery Belt', 'belt'],
  ['Accumulator Wand', 'wand'], ['Congregator Wand', 'wand'],
  ['Alternating Sceptre', 'sceptre'], ['Oscillating Sceptre', 'sceptre'], ['Stabilising Sceptre', 'sceptre'],
  ['Anarchic Spiritblade', 'one-hand sword'], ['Capricious Spiritblade', 'one-hand sword'],
  ['Apex Cleaver', 'two-hand axe'], ['Honed Cleaver', 'two-hand axe'],
  ['Banishing Blade', 'two-hand sword'], ['Blasting Blade', 'two-hand sword'],
  ['Battery Staff', 'staff'], ['Reciprocation Staff', 'staff'],
  ['Eventuality Rod', 'warstaff'], ['Potentiality Rod', 'warstaff'],
  ['Boom Mace', 'one-hand mace'], ['Crack Mace', 'one-hand mace'],
  ['Crushing Force Magnifier', 'two-hand mace'], ['Impact Force Propagator', 'two-hand mace'],
  ['Disapprobation Axe', 'one-hand axe'], ['Psychotic Axe', 'one-hand axe'],
  ['Flashfire Blade', 'rune dagger'], ['Infernal Blade', 'rune dagger'],
  ['Pneumatic Dagger', 'dagger'], ['Pressurised Dagger', 'dagger'],
  ['Foundry Bow', 'bow'], ['Solarine Bow', 'bow'],
  ['Malign Fangs', 'claw'], ['Void Fangs', 'claw'],
  ['Cold-attuned Buckler', 'shield'], ['Polar Buckler', 'shield'],
  ['Heat-attuned Tower Shield', 'shield'], ['Magmatic Tower Shield', 'shield'],
  ['Subsuming Spirit Shield', 'shield'], ['Transfer-attuned Spirit Shield', 'shield']
]

const experimentedRow = ([name, cls]: [string, string]): ContentRow => ({
  id: `exp-${slug(name)}`,
  label: name,
  tier: `Experimented ${cls}`,
  reward: [{ name, qty: 1 }],
  cost: [],
  kind: 'base',
  howTo: 'Experimented base: only from the final curio of a Grand Heist Blueprint whose target is "Replicas or Experimented Items" (Laboratory, Prohibited Library, Tunnels). Value is the cheapest listed version on poe.ninja; item level 84+ and influenced bases sell for more.'
})

// rare curio rewards per Blueprint target (poedb Curio Display)
const CURIO: Array<[string, string]> = [
  ['Expedition\'s End', 'Bunker'], ['Fated End', 'Bunker'], ['Shattershard', 'Bunker'],
  ['Actum', 'Smuggler\'s Den'], ['The Hidden Blade', 'Smuggler\'s Den'], ['The Fulcrum', 'Smuggler\'s Den'],
  ['Crest of Desire', 'Repository'], ['Font of Thunder', 'Repository'], ['The Iron Mass', 'Repository']
]

const curioRow = ([name, room]: [string, string]): ContentRow => ({
  id: `curio-${slug(name)}`,
  label: name,
  tier: `${room} curio`,
  reward: [{ name, qty: 1 }],
  cost: [],
  howTo: `Rare reward from the final curio of a ${room} Grand Heist Blueprint (poedb). Pick the curio whose item is worth the most; Blueprints show the curio rewards once a wing is revealed.`
})

export const HEIST_CONTENT: ContentDef = {
  id: 'heist',
  name: 'Heist',
  game: 'poe1',
  summary: 'Heist Contracts and Blueprints drop in maps and are run from the Rogue Harbour with a hired rogue. Contracts are short single-room heists; Blueprints are Grand Heists with several wings, where the final curio displays hold replica uniques, Experimented base types and rare uniques. Contracts and Blueprints have no poe.ninja price, so this list prices what they give.',
  farm: [
    'Contracts and Blueprints drop in maps (Heist atlas passives, Heist scarabs / threads where the league has them); trade for them if you want a specific job.',
    'Every Contract of level 68+ gives a Blueprint Reveal (lower ones only within 3 levels of your character). A Blueprint needs one Reveal per wing plus Rogue\'s Markers (Whakano about 3000 per wing, cheaper with Gianna or Niles).',
    'Pick Blueprints by target: Laboratory, Prohibited Library and Tunnels for replicas and Experimented bases; Bunker, Records Office and Mansion for enchanted armaments; Smuggler\'s Den, Repository and Underbelly for trinkets or currency.',
    'Rogue\'s Markers drop in Heists and sell in bulk; the "Rogue\'s Marker" row shows what one is worth.',
    'Thief\'s Trinkets and enchanted rare gear from the curios have no poe.ninja price: check them with the price check (Ctrl+D).'
  ],
  sources: [
    { label: 'Blueprints (poedb)', url: POEDB_BLUEPRINTS },
    { label: 'Curio Display (poedb)', url: POEDB_CURIO },
    { label: 'Experimented base type (poedb)', url: POEDB_EXPERIMENTED }
  ],
  updated: '2026-12-03',
  hint: 'Replicas: the most valuable on poe.ninja today. Contracts and Blueprints have no price; their rows say what to run. Click a row for how to get it.',
  rows: [
    {
      id: 'markers',
      label: 'Rogue\'s Marker',
      tier: 'currency',
      reward: [{ name: 'Rogue\'s Marker', qty: 1 }],
      cost: [],
      howTo: 'Drops from Heist monsters and chests (and in maps with the Heist mechanic). Pays for Contracts and Blueprint reveals; sell spares in bulk.'
    },
    {
      id: 'blueprint',
      label: 'Grand Heist Blueprint',
      tier: 'Blueprint',
      reward: [],
      cost: [],
      rewardNote: 'not on poe.ninja',
      howTo: 'Drops in maps. Reveal each wing with a Blueprint Reveal (from Contracts) plus Rogue\'s Markers. Worth it for the final curio: see the replica, Experimented base and curio rows for what each target gives.'
    },
    {
      id: 'contract',
      label: 'Heist Contract',
      tier: 'Contract',
      reward: [],
      cost: [],
      rewardNote: 'not on poe.ninja',
      howTo: 'Drops in maps. Run level 68+ Contracts for the Blueprint Reveal and Rogue\'s Markers; the contract names its target item, and reward chests on the way drop currency and items.'
    },
    {
      id: 'tempering',
      label: 'Tempering Orb',
      tier: 'Bunker curio',
      reward: [{ name: 'Tempering Orb', qty: 1 }],
      cost: [],
      howTo: 'Rare reward from the final curio of a Bunker Grand Heist Blueprint (poedb).'
    },
    {
      id: 'tailoring',
      label: 'Tailoring Orb',
      tier: 'Bunker curio',
      reward: [{ name: 'Tailoring Orb', qty: 1 }],
      cost: [],
      howTo: 'Rare reward from the final curio of a Bunker Grand Heist Blueprint (poedb).'
    },
    ...CURIO.map(curioRow),
    ...EXPERIMENTED.map(experimentedRow)
  ],
  ninjaRows: [
    { type: ['UniqueWeapon', 'UniqueArmour', 'UniqueAccessory', 'UniqueJewel', 'UniqueFlask'], prefix: 'Replica ', top: 20, tier: 'Replica', howTo: 'Replica unique: from the final curio of a Laboratory, Prohibited Library or Tunnels Grand Heist Blueprint (and rarely Contract reward chests). Sell, or keep for the build.' }
  ]
}
