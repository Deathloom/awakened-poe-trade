// Deathloom fork (Content value wave 1, 3 Dec 2026): Essences, PoE1 and PoE2.
// Rows are built from the essences poe.ninja lists (so new essence types show up by
// themselves): the top tiers as drops, PoE1's vendor upgrade (3 Shrieking → 1
// Deafening of the same type), and the essences only a corruption makes.
// Pure logic, unit-tested in tests/content-value.test.mjs.
import type { ContentDef, ContentRow, PriceLookup } from './content-value'

// PoE1: Misery / Envy / Dread / Scorn (Screaming and up) and the four specials only
// come from corrupting an essence monolith with a Remnant of Corruption
const POE1_CORRUPT_TYPES = new Set(['Misery', 'Envy', 'Dread', 'Scorn'])
const POE1_SPECIAL = /^Essence of (Hysteria|Insanity|Horror|Delirium)$/
const POE1_TIERED = /^(Shrieking|Deafening) Essence of (\w+)$/
// PoE2: corrupted essences (no tier word)
const POE2_SPECIAL = /^Essence of (Hysteria|Insanity|Horror|Delirium|the Abyss|Abyss)$/
const POE2_TIERED = /^(Greater|Perfect) Essence of (.+)$/

const REMNANT = 'Remnant of Corruption'
const VAAL = 'Vaal Orb'

function names (items: readonly PriceLookup[]): Set<string> {
  const out = new Set<string>()
  for (const it of items) if (/Essence of /.test(it.name)) out.add(it.name)
  return out
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-')

export function poe1EssenceRows (items: readonly PriceLookup[]): ContentRow[] {
  const all = names(items)
  const rows: ContentRow[] = []
  const corruptCost = (what: string) => `a ${REMNANT} on an essence monolith holding ${what} (random: it can also add, reroll or upgrade the essences, or break the monster out)`
  for (const name of [...all].sort()) {
    const special = POE1_SPECIAL.exec(name)
    if (special) {
      rows.push({
        id: `corrupt-${slug(special[1])}`,
        label: name,
        tier: 'corrupt',
        reward: [{ name, qty: 1 }],
        cost: [{ name: REMNANT, qty: 1 }],
        costNote: corruptCost('a Screaming or higher essence'),
        howTo: `Only from corrupting an essence monolith with a ${REMNANT} (Screaming or higher essences can turn into it). Never from a plain drop or a vendor recipe.`
      })
      continue
    }
    const m = POE1_TIERED.exec(name)
    if (!m || m[1] !== 'Deafening') continue
    const type = m[2]
    const corruptOnly = POE1_CORRUPT_TYPES.has(type)
    rows.push({
      id: `drop-${slug(type)}`,
      label: name,
      tier: corruptOnly ? 'corrupt' : 'Deafening',
      reward: [{ name, qty: 1 }],
      cost: corruptOnly ? [{ name: REMNANT, qty: 1 }] : [],
      costNote: corruptOnly ? corruptCost('a Deafening essence') : undefined,
      howTo: corruptOnly
        ? `Essence of ${type} only comes from corrupting an essence monolith with a ${REMNANT}. Then vendor 3 Shrieking for 1 Deafening.`
        : 'Essence monoliths in T6+ maps (Deafening is the top tier; Amplified Energies on the atlas gives more Shrieking ones), or vendor 3 Shrieking of the same type for 1.'
    })
    const shrieking = `Shrieking Essence of ${type}`
    if (all.has(shrieking)) {
      rows.push({
        id: `up-${slug(type)}`,
        label: `3 Shrieking → ${name}`,
        tier: 'vendor 3→1',
        reward: [{ name, qty: 1 }],
        cost: [{ name: shrieking, qty: 3 }],
        howTo: `Vendor recipe: sell 3 ${shrieking} to any vendor for 1 ${name}. Worth it when the profit is green; buy the Shrieking ones in bulk from the Currency Exchange.`
      })
    }
  }
  return rows
}

export function poe2EssenceRows (items: readonly PriceLookup[]): ContentRow[] {
  const all = names(items)
  const rows: ContentRow[] = []
  for (const name of [...all].sort()) {
    const special = POE2_SPECIAL.exec(name)
    if (special) {
      rows.push({
        id: `corrupt-${slug(special[1])}`,
        label: name,
        tier: 'corrupt',
        reward: [{ name, qty: 1 }],
        cost: [{ name: VAAL, qty: 1 }],
        costNote: `a ${VAAL} on an essence monster's crystal (random result, it may only upgrade or break the essence)`,
        howTo: `Corrupted essence: from using a ${VAAL} on an essence encounter's crystal before you free the monster. The result is random.`
      })
      continue
    }
    const m = POE2_TIERED.exec(name)
    if (!m) continue
    rows.push({
      id: `${slug(m[1])}-${slug(m[2])}`,
      label: name,
      tier: m[1],
      reward: [{ name, qty: 1 }],
      cost: [],
      howTo: m[1] === 'Perfect'
        ? 'Top tier: rare drop from essence encounters in high tier waystones. Can also come from corrupting an essence encounter.'
        : 'Essence encounters (monsters held in a crystal) in maps; higher waystone tiers give more Greater ones.'
    })
  }
  return rows
}

export const ESSENCE_CONTENT_POE1: ContentDef = {
  id: 'essence',
  name: 'Essences',
  game: 'poe1',
  summary: 'Essence monsters are held in crystal monoliths in maps; freeing one drops its essences. Higher tiers (Shrieking, Deafening) are worth the most, and a Remnant of Corruption can turn them into corrupt-only essences.',
  farm: [
    'Run T6+ maps: below that you mostly get low tier essences.',
    'Atlas: Amplified Energies (more Shrieking), Prolific Essence (one more essence monster per map), Crystal Lattice and the extra essence chance passives.',
    'Scarabs: 3 Essence Scarabs + 1 Essence Scarab of Ascent is the simple setup (Ascent upgrades the essences).',
    'Corrupt the monolith with a Remnant of Corruption only when it holds Screaming or higher essences (the corrupt-only ones are where the money is), and only if your build can kill the stronger monster.',
    'Sell Deafening essences in bulk on the Currency Exchange; vendor 3 Shrieking for 1 Deafening when the upgrade row shows profit.'
  ],
  sources: [
    { label: 'Essence farming guide (maxroll)', url: 'https://maxroll.gg/poe/currency/essence-farming-guide' },
    { label: 'Essences (poedb)', url: 'https://poedb.tw/us/Essence' }
  ],
  updated: '2026-12-03',
  hint: 'Rows are every essence poe.ninja lists. Corrupt rows count one Remnant of Corruption as the cost, but the result is random (≤). Click a row for how to get it.',
  rows: [],
  rowsFor: poe1EssenceRows
}

export const ESSENCE_CONTENT_POE2: ContentDef = {
  id: 'essence',
  name: 'Essences',
  game: 'poe2',
  summary: 'Essence encounters hold monsters in crystals; freeing one drops its essences (Lesser, normal, Greater, Perfect). Perfect and corrupted essences are worth the most.',
  farm: [
    'Run essence encounters in waystones; higher tiers give more Greater and Perfect essences.',
    'Take the essence passives on the atlas tree.',
    'A Vaal Orb on the crystal before you free the monster can make a corrupted essence (Hysteria, Delirium, Horror, Insanity): random, it can also just upgrade or break it.',
    'The Reforging Bench turns 3 of the same essence into 1 random essence (rarely a Greater one): only worth it for cheap essences.',
    'Sell in bulk on the Currency Exchange.'
  ],
  sources: [
    { label: 'Essences guide (mobalytics)', url: 'https://mobalytics.gg/poe-2/guides/essences' },
    { label: 'Reforging Bench guide (maxroll)', url: 'https://maxroll.gg/poe2/resources/reforging-bench-guide' }
  ],
  updated: '2026-12-03',
  hint: 'Rows are every essence poe.ninja lists. Corrupt rows count one Vaal Orb as the cost, but the result is random (≤). Click a row for how to get it.',
  rows: [],
  rowsFor: poe2EssenceRows
}
