// Deathloom fork (Content value wave 2, 3 Dec 2026): Legion, PoE1 only.
// Splinters → Emblem (keep or combine?), the Timeless Jewel each Legion General drops,
// and the top Incubators (Legion is their main source). PoE2 has no Legion: its
// Timeless splinters exist in the game files but are "Not in game" (poe2db, 3 Dec 2026).
// Recipes from poedb (100 splinters per Emblem, at least 2 different Emblems open a Domain).
// Pure data, checked in tests/content-value.test.mjs.
import type { ContentDef, ContentRow } from './content-value'

// faction, splinter name, emblem name, the General's Timeless Jewel
export const LEGION_FACTIONS: Array<[string, string, string, string]> = [
  ['Karui', 'Timeless Karui Splinter', 'Timeless Karui Emblem', 'Lethal Pride'],
  ['Maraketh', 'Timeless Maraketh Splinter', 'Timeless Maraketh Emblem', 'Brutal Restraint'],
  ['Eternal Empire', 'Timeless Eternal Empire Splinter', 'Timeless Eternal Emblem', 'Elegant Hubris'],
  ['Templar', 'Timeless Templar Splinter', 'Timeless Templar Emblem', 'Militant Faith'],
  ['Vaal', 'Timeless Vaal Splinter', 'Timeless Vaal Emblem', 'Glorious Vanity']
]

export const SPLINTERS_PER_EMBLEM = 100

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

const emblemRow = ([faction, splinter, emblem]: [string, string, string, string]): ContentRow => ({
  id: `emblem-${slug(faction)}`,
  label: `Make ${emblem}`,
  tier: 'combine',
  reward: [{ name: emblem, qty: 1 }],
  cost: [{ name: splinter, qty: SPLINTERS_PER_EMBLEM }],
  howTo: `Combine ${SPLINTERS_PER_EMBLEM} ${splinter} into a ${emblem}. Profit > 0: combine and sell (or run) the Emblem. Profit < 0: sell the splinters in bulk. ${faction} splinters drop when you break ${faction} soldiers frozen in a Legion encounter.`
})

const jewelRow = ([faction, , emblem, jewel]: [string, string, string, string]): ContentRow => ({
  id: `jewel-${slug(jewel)}`,
  label: jewel,
  tier: `${faction} General`,
  reward: [{ name: jewel, qty: 1 }],
  cost: [],
  howTo: `Dropped by the ${faction} General in the Domain of Timeless Conflict (put ${emblem} in the Map Device with at least one other, different Emblem). Value is the cheapest listed seed: a wanted seed / keystone sells for much more, so price check each one (Ctrl+D). Generals also roam Legion encounters in maps.`
})

export const LEGION_CONTENT: ContentDef = {
  id: 'legion',
  name: 'Legion',
  game: 'poe1',
  summary: 'A Legion monolith in a map freezes two armies when you touch it. Break the frozen soldiers (Sergeants and Generals hold chests) for splinters, Incubators and loot. 100 splinters of one faction make its Emblem; two or more different Emblems open the Domain of Timeless Conflict, where each faction\'s General drops its Timeless Jewel.',
  farm: [
    'Take the Legion atlas passives (more Legion encounters, more splinters, Sergeants / Generals) and run them in high tier maps.',
    'Use AoE and fast clear: you only have the timer to break as many soldiers as you can, and the chests (Sergeants, Generals) hold the loot.',
    'Check the "Make … Emblem" rows: if the Emblem is worth more than 100 splinters, combine; if not, sell splinters in bulk.',
    'Run Emblems yourself (2 to 5 different ones in the Map Device) for Timeless Jewels, or sell them: compare the Emblem rows to the jewel rows.',
    'Incubators drop a lot in Legion: the top ones are listed below; cheap ones are worth applying to your gear for the extra item drop.'
  ],
  sources: [
    { label: 'Emblems (poedb)', url: 'https://poedb.tw/us/Emblem' },
    { label: 'Timeless Karui Emblem (poedb)', url: 'https://poedb.tw/us/Timeless_Karui_Emblem' },
    { label: 'Legion guide (maxroll)', url: 'https://maxroll.gg/poe/leagues/legion-league-guide' }
  ],
  updated: '2026-12-03',
  hint: 'Jewel rows are the cheapest seed (good seeds sell for far more). Incubator rows are today\'s top poe.ninja list. Click a row for how to get it.',
  rows: [
    ...LEGION_FACTIONS.map(emblemRow),
    ...LEGION_FACTIONS.map(jewelRow)
  ],
  ninjaRows: [
    { type: 'Incubator', top: 10, tier: 'Incubator', howTo: 'Drops mostly from Legion encounters (also rarely from any monster). Apply it to a gear item: after that item\'s wearer kills enough monsters it drops the incubated item. Sell valuable ones, use cheap ones.' }
  ]
}
