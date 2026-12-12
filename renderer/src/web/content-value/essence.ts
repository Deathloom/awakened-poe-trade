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
// PoE2: corrupted essences (no tier word), only from a Vaal Orb on an imprisoned
// essence monster. Checked 4 Dec 2026 against the 0.5.4 timesaver guide, mobalytics
// and the 0.3.0 iggm guide: the Vaal outcomes agree; which tier it needs (Greater or
// Perfect) does not, so that part stays flagged unsure.
const POE2_SPECIAL = /^Essence of (Hysteria|Insanity|Horror|Delirium)$/
// PoE2: the Abyss essence comes from an essence monster in an Abyss, not from a Vaal Orb
const POE2_ABYSS = /^Essence of (the )?Abyss$/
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
        costNote: `a ${VAAL} on an imprisoned essence monster before you free it (random: most often it frees the monster for nothing, rerolls or adds an essence; only rarely does it turn a top essence into a corrupted one)`,
        howTo: `Corrupted essence: only from a ${VAAL} on an imprisoned essence monster before you free it, and only when it holds a high tier essence. The chance is small (guides put the upgrade at about 1%). Unsure: guides differ on whether it needs a Greater or a Perfect essence.`
      })
      continue
    }
    if (POE2_ABYSS.test(name)) {
      rows.push({
        id: 'abyss',
        label: name,
        tier: 'Abyss',
        reward: [{ name, qty: 1 }],
        cost: [],
        howTo: 'Abyss essence: from an essence monster that sits in an Abyss in maps (where the two overlap), not from a Vaal Orb. Unsure: from 0.3 guides, check in game.'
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
        ? 'Top tier: rare drop from imprisoned essence monsters in maps (the Resonant Lattice atlas passive raises the chance). A Vaal Orb on the monster can rarely raise its essence a tier.'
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
  summary: 'Imprisoned essence monsters wait in crystals in the campaign and maps; freeing and killing one drops its essences (Lesser, normal, Greater, Perfect). Perfect and corrupted essences are worth the most.',
  farm: [
    'Run essence encounters in waystones; higher tiers give more Greater and Perfect essences.',
    'Take the essence passives on the atlas tree.',
    'A Vaal Orb on the monster before you free it is a gamble: it can free the monster for nothing, reroll its essences, add one, or (rarely) raise one a tier, which is how corrupted essences (Hysteria, Delirium, Horror, Insanity) are made. Unsure: guides differ on whether that needs a Greater or a Perfect essence.',
    'Essence monsters inside an Abyss can drop the Abyss essence (unsure: 0.3 guides).',
    'The Forgemaster\'s Bench (was the Reforging Bench) turns 3 of the same essence into 1 random essence (rarely a Greater one): only worth it for cheap essences.',
    'Sell in bulk on the Currency Exchange.'
  ],
  sources: [
    { label: 'Essences guide (mobalytics)', url: 'https://mobalytics.gg/poe-2/guides/essences' },
    { label: 'Essence guide, 0.5.4 (timesaver)', url: 'https://timesaver.gg/blog/poe2-essence-guide' },
    { label: 'Forgemaster\'s Bench guide (maxroll, written as Reforging Bench)', url: 'https://maxroll.gg/poe2/resources/reforging-bench-guide' }
  ],
  updated: '2026-12-04',
  hint: 'Rows are every essence poe.ninja lists. Corrupt rows count one Vaal Orb as the cost, but it rarely works (≤). Click a row for how to get it.',
  rows: [],
  rowsFor: poe2EssenceRows
}
