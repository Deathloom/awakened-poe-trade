// Deathloom fork (Content value wave 1, 3 Dec 2026): Blight (PoE1 only; PoE2 has no Blight).
// Rows: what each oil sells for, the most valuable Blighted and Blight-ravaged maps
// (straight from poe.ninja's lists, so no map names to keep up to date), and what
// popular amulet anoints cost in oils. Anoint recipes come from the game data the
// price check already uses (renderer/public/data/en/stats.ndjson, "Allocates …").
import type { ContentDef, ContentRow } from './content-value'

// low → high, the order Cassia's recipes use
export const BLIGHT_OILS = [
  'Clear Oil', 'Sepia Oil', 'Amber Oil', 'Verdant Oil', 'Teal Oil', 'Azure Oil', 'Indigo Oil',
  'Violet Oil', 'Crimson Oil', 'Black Oil', 'Opalescent Oil', 'Silver Oil', 'Golden Oil'
] as const

const LOW = 'Drops from Blight reward chests (the lanes you defend in a Blight encounter in any map). Common: worth selling in bulk at the Currency Exchange, or keep for anoints.'
const MID = 'Drops from Blight reward chests; more often in higher tier maps and Blighted maps.'
const HIGH = 'Rare drop from Blight reward chests: farm Blighted maps (T14+) and Blight-ravaged maps for these; tight layouts concentrate the chests.'

function oilHow (i: number): string {
  if (i <= 3) return LOW
  if (i <= 9) return MID
  return HIGH
}

const oilRows: ContentRow[] = BLIGHT_OILS.map((name, i) => ({
  id: `oil:${name}`,
  label: name,
  tier: 'Oil',
  reward: [{ name, qty: 1 }],
  cost: [],
  howTo: `${oilHow(i)} Tier ${i + 1} of 13: three of the same oil on an amulet (at Cassia) allocate a notable, so higher oils are worth more.`
}))

const extraOilRows: ContentRow[] = [
  { id: 'oil:Tainted Oil', label: 'Tainted Oil', tier: 'Oil', reward: [{ name: 'Tainted Oil', qty: 1 }], cost: [], howTo: 'Special oil from Blight-ravaged content (not one of the 13 tiers). Check what it sells for before you use it.' },
  { id: 'oil:Prismatic Oil', label: 'Prismatic Oil', tier: 'Oil', reward: [{ name: 'Prismatic Oil', qty: 1 }], cost: [], howTo: 'Special oil from Blight-ravaged content (not one of the 13 tiers). Check what it sells for before you use it.' }
]

// popular amulet anoints and their oils (game data, highest oil first)
const ANOINTS: Array<[string, string[]]> = [
  ['Whispers of Doom', ['Golden Oil', 'Golden Oil', 'Golden Oil']],
  ['Charisma', ['Golden Oil', 'Golden Oil', 'Opalescent Oil']],
  ['Sovereignty', ['Silver Oil', 'Silver Oil', 'Silver Oil']],
  ['Influence', ['Golden Oil', 'Teal Oil', 'Verdant Oil']],
  ['Constitution', ['Golden Oil', 'Violet Oil', 'Teal Oil']],
  ['Ravenous Horde', ['Golden Oil', 'Silver Oil', 'Verdant Oil']],
  ['Heart of the Warrior', ['Golden Oil', 'Silver Oil', 'Violet Oil']],
  ['Arcane Capacitor', ['Golden Oil', 'Black Oil', 'Violet Oil']],
  ['Discipline and Training', ['Silver Oil', 'Silver Oil', 'Black Oil']],
  ['Herbalism', ['Silver Oil', 'Opalescent Oil', 'Teal Oil']],
  ['Devotion', ['Silver Oil', 'Crimson Oil', 'Crimson Oil']],
  ['Lord of the Dead', ['Silver Oil', 'Crimson Oil', 'Verdant Oil']],
  ['Tireless', ['Opalescent Oil', 'Opalescent Oil', 'Opalescent Oil']],
  ['Corruption', ['Black Oil', 'Black Oil', 'Crimson Oil']],
  ['Utmost Might', ['Crimson Oil', 'Azure Oil', 'Amber Oil']],
  ['Mystic Bulwark', ['Teal Oil', 'Teal Oil', 'Teal Oil']]
]

function countOils (oils: string[]): Array<{ name: string, qty: number }> {
  const out: Array<{ name: string, qty: number }> = []
  for (const name of oils) {
    const it = out.find(o => o.name === name)
    if (it) it.qty++
    else out.push({ name, qty: 1 })
  }
  return out
}

const anointRows: ContentRow[] = ANOINTS.map(([notable, oils]) => ({
  id: `anoint:${notable}`,
  label: `Anoint ${notable}`,
  tier: 'Anoint',
  reward: [],
  cost: countOils(oils),
  rewardNote: `${notable} on your amulet (anoints have no poe.ninja price)`,
  howTo: `Amulet anoint: ${oils.join(' + ')} at Sister Cassia. Cost is what the oils sell for; compare with an already-anointed amulet on trade. Any other notable: price check an anointed amulet to see its oils.`
}))

export const BLIGHT_CONTENT: ContentDef = {
  id: 'blight',
  name: 'Blight (oils, Blighted maps, anoints)',
  game: 'poe1',
  summary: 'Blight is a tower defence encounter: build towers to stop monsters reaching the pump, then open the reward chests at the end of each lane. Chests drop oils, Blighted maps and currency; Blighted maps are a whole map of Blight lanes.',
  farm: [
    'Spec the Blight atlas nodes (more Blight encounters, more Blighted maps from chests) and add Blight Threads to your maps.',
    'Use tight maps (fewer lanes, chests close together). Freeze, stun and empower towers are the safe picks.',
    'Blighted maps: run them yourself for oils, or sell them. T14+ Blighted maps can become Blight-ravaged maps (more lanes, better oils, harder).',
    'Before you run a Blighted map you can anoint it with up to three oils at Cassia for extra rewards / easier lanes.',
    'Sell oils in bulk at the Currency Exchange, or use three of them to anoint an amulet with a notable (Anoint rows below).'
  ],
  sources: [
    { label: 'Blight farming guide (3.29, timesaver.gg)', url: 'https://timesaver.gg/blog/poe-3-29-blight-farming-guide' },
    { label: 'Anointment recipes (poewiki)', url: 'https://www.poewiki.net/wiki/Anointment' }
  ],
  updated: '2026-12-03',
  note: 'Oils and maps priced live with poe.ninja (maps: the most valuable on poe.ninja today). Anoint recipes from game data; anoints themselves have no price, so their rows show the oil cost only.',
  rows: [...oilRows, ...extraOilRows, ...anointRows],
  ninjaRows: [
    { type: 'BlightRavagedMap', top: 8, tier: 'Ravaged', howTo: 'Blight-ravaged map: rare from Blight reward chests, or convert T14+ Blighted maps (Blight thread / atlas modifiers that turn them Blight-ravaged). Sell, or run it for Silver and Golden Oils.' },
    { type: 'BlightedMap', top: 8, tier: 'Blighted', howTo: 'Blighted map: drops from Blight reward chests in maps (the atlas node "more Blighted maps in Blight chests" helps). Sell, or run it at the Map Device for oils.' }
  ]
}
