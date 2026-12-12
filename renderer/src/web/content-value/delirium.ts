// Deathloom fork (Content value, 3 Dec 2026): Delirium, PoE1 and PoE2.
// PoE1: every Delirium Orb poe.ninja lists (rows built from the live list, so 3.30's
//   renames such as Skittering → Threaded need no code change) + Simulacrum Splinters.
// PoE2: every Liquid Emotion poe.ninja lists, the 3 → 1 next-emotion upgrade where both
//   are priced, + Simulacrum Splinters.
// Pure logic, unit-tested in tests/content-value.test.mjs.
import type { ContentDef, ContentRow, PriceLookup } from './content-value'

export const SPLINTERS_PER_SIMULACRUM = 300

function simulacrumRows (where: string): ContentRow[] {
  return [
    {
      id: 'simulacrum-combine',
      label: `Combine ${SPLINTERS_PER_SIMULACRUM} splinters into a Simulacrum`,
      reward: [{ name: 'Simulacrum', qty: 1 }],
      cost: [{ name: 'Simulacrum Splinter', qty: SPLINTERS_PER_SIMULACRUM }],
      howTo: `Profit = selling a Simulacrum instead of its ${SPLINTERS_PER_SIMULACRUM} splinters. Splinters stack to ${SPLINTERS_PER_SIMULACRUM} and combine into a Simulacrum on their own. ${where}`
    },
    {
      id: 'simulacrum-splinters',
      label: `${SPLINTERS_PER_SIMULACRUM} Simulacrum Splinters`,
      reward: [{ name: 'Simulacrum Splinter', qty: SPLINTERS_PER_SIMULACRUM }],
      cost: [],
      howTo: `What a full stack sells for as splinters. ${where}`
    }
  ]
}

const byCategory = (items: readonly PriceLookup[], category: string, re: RegExp) => {
  const seen = new Set<string>()
  const out: PriceLookup[] = []
  for (const it of items) {
    if (it.category !== category || !re.test(it.name) || seen.has(it.name)) continue
    seen.add(it.name)
    out.push(it)
  }
  return out
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

// ── PoE1 ──────────────────────────────────────────────────────────────────────

const POE1_SPLINTER_HOW = 'Splinters drop from Delirium monsters in maps (Simulacrum Splinter atlas passives raise the stack size).'

const POE1_ORB_HOW = 'Drops from Delirium: Mirror of Delirium encounters in maps and Delirium bosses, more in higher tier maps (3.30). Use: reforge a rare map with a Delirious modifier that adds this orb\'s reward type (same orb stacks to 100%; each 20% = one extra reward).'

export function delirium1Rows (items: readonly PriceLookup[]): ContentRow[] {
  return byCategory(items, 'delirium-orbs', /Delirium Orb$/).map(it => ({
    id: `orb-${slug(it.name)}`,
    label: it.name,
    reward: [{ name: it.name, qty: 1 }],
    cost: [],
    howTo: POE1_ORB_HOW
  }))
}

export const DELIRIUM_POE1: ContentDef = {
  id: 'delirium',
  name: 'Delirium',
  game: 'poe1',
  summary: 'Walk into a Mirror of Delirium in a map: fog spreads, monsters get harder and drop extra rewards, Simulacrum Splinters, Delirium Orbs and Cluster Jewels. 300 splinters make a Simulacrum (a 15-wave Delirium arena).',
  farm: [
    'Allocate the Delirium atlas passives (more Mirrors of Delirium) and run high tier maps: 3.30 raised orb, cluster jewel and splinter drops in higher areas.',
    'Rare maps can roll the "Mirror of Delirium" suffix; Delirium Orbs reforge a rare map to make it Delirious with their reward type.',
    'Push deep into the fog before it fades: more fog progress = more rewards and splinters.',
    'Sell splinters in bulk, or combine 300 into a Simulacrum and sell or run it (compare the two rows below).',
    'Cluster Jewels drop too: price check each one (Ctrl+D), their value depends on the enchant and passive count.'
  ],
  sources: [
    { label: '3.30 patch notes (poedb)', url: 'https://poedb.tw/Version_3.30.0' },
    { label: 'Delirium Orbs (poedb)', url: 'https://poedb.tw/us/Delirium_Orb' }
  ],
  updated: '2026-12-03',
  hint: 'Click a row for how to get it. Delirium Orb rows come from today\'s poe.ninja list.',
  rows: simulacrumRows(POE1_SPLINTER_HOW),
  rowsFor: items => [...simulacrumRows(POE1_SPLINTER_HOW), ...delirium1Rows(items)]
}

// ── PoE2 ──────────────────────────────────────────────────────────────────────

const POE2_SPLINTER_HOW = 'Splinters drop from Delirium monsters in higher tier waystones.'

// lowest → highest; 3 of one upgrade to 1 of the next at the Forgemaster's Bench
export const EMOTION_ORDER = ['Ire', 'Guilt', 'Greed', 'Paranoia', 'Envy', 'Disgust', 'Despair', 'Fear', 'Suffering', 'Isolation'] as const
const EMOTION_RE = /\bLiquid (?!Verisium)(\w+)$/

const POE2_EMOTION_HOW = 'Drops from Delirium encounters (Delirium Mirror in a map, Delirium Precursor Tablet) and Simulacrum; more fog progress = more emotions. Ancient ones need the Delirium atlas tree nodes. Use: instill amulets (a notable passive) or waystones.'

export function delirium2Rows (items: readonly PriceLookup[]): ContentRow[] {
  const emotions = byCategory(items, 'liquid-emotions', EMOTION_RE)
  const rows: ContentRow[] = emotions.map(it => ({
    id: `emotion-${slug(it.name)}`,
    label: it.name,
    tier: it.name.startsWith('Ancient ') ? 'ancient' : undefined,
    reward: [{ name: it.name, qty: 1 }],
    cost: [],
    howTo: POE2_EMOTION_HOW
  }))
  // upgrade rows: same family (Ancient or not), next emotion in the order
  const find = (word: string, ancient: boolean) => emotions.find(it =>
    it.name.match(EMOTION_RE)?.[1] === word && it.name.startsWith('Ancient ') === ancient)
  for (const ancient of [false, true]) {
    for (let i = 0; i + 1 < EMOTION_ORDER.length; i++) {
      const from = find(EMOTION_ORDER[i], ancient)
      const to = find(EMOTION_ORDER[i + 1], ancient)
      if (!from || !to) continue
      rows.push({
        id: `upgrade-${slug(from.name)}`,
        label: `Upgrade 3 ${from.name} → ${to.name}`,
        tier: 'upgrade',
        reward: [{ name: to.name, qty: 1 }],
        cost: [{ name: from.name, qty: 3 }],
        howTo: `Forgemaster's Bench: 3 ${from.name} make 1 ${to.name}. Worth it when the profit is positive; otherwise sell the 3.`
      })
    }
  }
  return rows
}

export const DELIRIUM_POE2: ContentDef = {
  id: 'delirium',
  name: 'Delirium',
  game: 'poe2',
  summary: 'Touch a Delirium Mirror in a map: fog spreads, killed monsters fill a reward bar, and Liquid Emotions drop when it ends. Simulacrum Splinters drop in higher waystones; 300 make a Simulacrum (opened at the Realmgate).',
  farm: [
    'Take the Delirium atlas nodes, then run waystones with a Delirium Mirror, or put a Delirium Precursor Tablet in a Tower to guarantee one.',
    'Kill as much as you can in the fog: the reward bar sets how many emotions drop.',
    'Simulacrum Splinters drop from Delirium monsters in higher tier waystones; sell them or combine 300 into a Simulacrum (compare the two rows below).',
    'Upgrade emotions at the Forgemaster\'s Bench (3 → 1 of the next) only when the upgrade row shows a profit.',
    'Ancient emotions (Time-Lost jewel instills) need the Delirium atlas tree nodes.'
  ],
  sources: [
    { label: 'Liquid Emotions (poe2db)', url: 'https://poe2db.tw/Liquid_Emotions' },
    { label: 'Delirium guide (maxroll)', url: 'https://maxroll.gg/poe2/resources/delirium' }
  ],
  updated: '2026-12-03',
  hint: 'Click a row for how to get it. Emotion rows come from today\'s poe.ninja list; check the upgrade recipe in game each league.',
  rows: simulacrumRows(POE2_SPLINTER_HOW),
  rowsFor: items => [...simulacrumRows(POE2_SPLINTER_HOW), ...delirium2Rows(items)]
}
