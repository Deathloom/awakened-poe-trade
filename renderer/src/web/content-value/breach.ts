// Deathloom fork (Content value wave 1, 3 Dec 2026): Breach, PoE1 and PoE2.
// PoE1: splinters → Breachstone (keep or combine?), and Blessings that upgrade a
// Breach Lord's unique into its blessed version (unique + blessing → upgraded unique).
// PoE2: splinters → Breachstone, and the Catalysts that Breach Hands drop.
// Rows only name items; values come live from poe.ninja (Fragment, Unique, PoE2 Breach).
// Pure data, checked in tests/content-value.test.mjs.
import type { ContentDef, ContentRow } from './content-value'

const POEDB_BREACH = 'https://poedb.tw/us/Breach'
const POEDB_330 = 'https://poedb.tw/Version_3.30.0'
const MAXROLL_POE2 = 'https://maxroll.gg/poe2/resources/breach'

const LORDS = ['Xoph', 'Tul', 'Esh', 'Uul-Netol', 'Chayula'] as const
type Lord = typeof LORDS[number]

// Breachstone = 100 splinters of that lord (combine in the inventory)
const stoneRow = (lord: Lord): ContentRow => ({
  id: `stone-${lord.toLowerCase()}`,
  label: `Make ${lord}'s Breachstone`,
  tier: 'combine',
  reward: [{ name: `${lord}'s Breachstone`, qty: 1 }],
  cost: [{ name: `Splinter of ${lord}`, qty: 100 }],
  howTo: `Combine 100 Splinter of ${lord} into ${lord}'s Breachstone. Profit > 0: combine and sell (or run) the stone. Profit < 0: sell the splinters in bulk instead. Splinters drop in Breaches (Breach Thread on the map, Breach atlas passives).`
})

// unique + Blessing of <lord> → blessed unique (Blessings drop from the lord in his Breachstone)
const UPGRADES: Array<[Lord, string, string]> = [
  ['Xoph', "Xoph's Heart", "Xoph's Blood"],
  ['Xoph', "Xoph's Inception", "Xoph's Nurture"],
  ['Xoph', 'The Formless Flame', 'The Formless Inferno'],
  ['Tul', 'Tulborn', 'Tulfall'],
  ['Tul', 'The Snowblind Grace', 'The Perfect Form'],
  ['Tul', 'The Halcyon', 'The Pandemonius'],
  ['Esh', 'Hand of Thought and Motion', 'Hand of Wisdom and Action'],
  ['Esh', 'Voice of the Storm', 'Choir of the Storm'],
  ['Esh', "Esh's Mirror", "Esh's Visage"],
  ['Uul-Netol', "Uul-Netol's Kiss", "Uul-Netol's Embrace"],
  ['Uul-Netol', 'The Infinite Pursuit', 'The Red Trail'],
  ['Uul-Netol', 'The Anticipation', 'The Surrender'],
  ['Chayula', 'Severed in Sleep', 'United in Dream'],
  ['Chayula', 'Skin of the Loyal', 'Skin of the Lords'],
  ['Chayula', 'The Blue Dream', 'The Blue Nightmare'],
  ['Chayula', 'The Green Dream', 'The Green Nightmare'],
  ['Chayula', 'The Red Dream', 'The Red Nightmare']
]

const upgradeRow = ([lord, from, to]: [Lord, string, string]): ContentRow => ({
  id: `bless-${to.toLowerCase().replace(/[^a-z]+/g, '-')}`,
  label: `${from} → ${to}`,
  tier: lord,
  reward: [{ name: to, qty: 1 }],
  cost: [{ name: from, qty: 1 }, { name: `Blessing of ${lord}`, qty: 1 }],
  howTo: `Use Blessing of ${lord} on ${from} to get ${to} (keeps its rolls). ${from} and the Blessing drop from ${lord} in ${lord}'s Breachstone, or buy both on trade. Values are the cheapest listed version (links / variants sell for more).`
})

export const BREACH_CONTENT: ContentDef = {
  id: 'breach',
  name: 'Breach',
  game: 'poe1',
  summary: 'Breaches open on a map and fill it with monsters of one Breach Lord. They drop that lord\'s splinters (100 make a Breachstone), Breach rings and currency. A Breachstone opens the lord\'s domain; the lord drops his Blessing and his uniques. A Blessing upgrades one of his uniques into its blessed version.',
  farm: [
    'Since 3.30 Breaches no longer spawn by chance in maps: put a Breach Thread in the Map Device, or take Eater of Worlds altars that drop Breach Threads.',
    'Take the Breach cluster on the atlas tree (reworked in 3.30) for more Breaches and splinters. The Temple\'s Breach Containment Chamber / House of the Others adds pack size to Breaches.',
    'Kill fast and keep moving: the Breach shrinks back after it stops growing. Clear the hand, pick up every splinter.',
    'Check "Make …\'s Breachstone": if the stone is worth more than 100 splinters, combine; if not, sell splinters in bulk.',
    'Run the stone (Map Device) for the lord\'s Blessing and uniques. Check the upgrade rows: unique + Blessing worth less than the blessed unique = upgrade before you sell.',
    'Breach rings (rare, with breach-only mods) are worth checking with the price check (Ctrl+D).'
  ],
  sources: [
    { label: 'Breach (poedb)', url: POEDB_BREACH },
    { label: '3.30 patch notes (poedb)', url: POEDB_330 }
  ],
  updated: '2026-12-03',
  rows: [
    ...LORDS.map(stoneRow),
    ...UPGRADES.map(upgradeRow)
  ]
}

// PoE2 Catalysts (poe.ninja "Breach" category): add quality to rings / amulets
const POE2_CATALYSTS: Array<[string, string]> = [
  ['Flesh Catalyst', 'life'],
  ['Neural Catalyst', 'mana'],
  ['Carapace Catalyst', 'defences'],
  ['Uul-Netol\'s Catalyst', 'physical'],
  ['Xoph\'s Catalyst', 'fire'],
  ['Tul\'s Catalyst', 'cold'],
  ['Esh\'s Catalyst', 'lightning'],
  ['Chayula\'s Catalyst', 'chaos'],
  ['Reaver Catalyst', 'attack'],
  ['Sibilant Catalyst', 'caster'],
  ['Skittering Catalyst', 'speed'],
  ['Adaptive Catalyst', 'attribute']
]

export const BREACH_CONTENT_POE2: ContentDef = {
  id: 'breach',
  name: 'Breach',
  game: 'poe2',
  summary: 'A Breach hand on a Waystone map opens a Breach: kill its monsters for Breach Splinters and Catalysts (quality for rings and amulets of one modifier type). 300 splinters make a Breachstone, the key to Xesht, We That Are One.',
  farm: [
    'Run Waystones with a Breach (the clasped hand). A Breach Precursor Tablet on a Watchtower guarantees Breaches on the maps it covers.',
    'Atlas passives: Waking Nightmare doubles splinters from the hands; Xesht\'s Madness drops more Catalysts (but rares get Soul Eater).',
    'Loot drops at the end of the Breach: wait for it before you move on.',
    'Check "Make a Breachstone": if it is worth more than 300 splinters, combine; if not, sell splinters in bulk.',
    'Sell Catalysts on the Currency Exchange; the ones at the top of this list are the ones worth farming for.'
  ],
  sources: [
    { label: 'Breach (Maxroll, PoE2)', url: MAXROLL_POE2 }
  ],
  updated: '2026-12-03',
  rows: [
    {
      id: 'stone',
      label: 'Make a Breachstone',
      tier: 'combine',
      reward: [{ name: 'Breachstone', qty: 1 }],
      cost: [{ name: 'Breach Splinter', qty: 300 }],
      howTo: 'Combine 300 Breach Splinters into a Breachstone (opens Xesht at the Realmgate). Profit > 0: combine; profit < 0: sell the splinters in bulk.'
    },
    ...POE2_CATALYSTS.map(([name, kind]): ContentRow => ({
      id: `cat-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`,
      label: name,
      tier: kind,
      reward: [{ name, qty: 1 }],
      cost: [],
      howTo: `Drops from Breaches (more with Xesht's Madness). Adds ${kind} modifier quality to a ring or amulet.`
    }))
  ]
}
