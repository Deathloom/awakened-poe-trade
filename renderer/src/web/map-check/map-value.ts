// Deathloom fork (W7, 3 Dec 2026): what a map / waystone is worth running.
// Reads the numbers from the item text (Item Quantity, Rarity, Pack Size, More
// Currency / Maps / Scarabs, PoE2 waystone lines), shows a tile for every number
// the farming goal cares about (0 when the map hasn't got it, so the gap shows),
// and a plain verdict for the chosen goal. Reward lines (Valdo's maps, Nightmare
// / vault rewards) are listed as they are. Pure: no Vue, unit-tested.

export type MapGame = 'poe1' | 'poe2'

export interface MapNumber {
  key: string
  label: string
  value: number
}

export interface FarmGoal {
  id: string
  label: string
  // tile keys this goal cares about, with a weight for the verdict
  weights: Record<string, number>
  // weighted total at which the map is "good" / "great" for the goal
  good: number
  great: number
}

const LABELS: Array<{ key: string, re: RegExp, label: string }> = [
  // 3.30: maps show Atlas Drops (it replaced Item Quantity; sums the map's "increased Atlas Drops" mods)
  { key: 'atlas', re: /^Atlas Drops: \+?(-?\d+)%/, label: 'Atlas drops' },
  { key: 'quantity', re: /^Item Quantity: \+?(-?\d+)%/, label: 'Quantity' },
  { key: 'rarity', re: /^Item Rarity: \+?(-?\d+)%/, label: 'Rarity' },
  { key: 'pack', re: /^(?:Monster )?Pack Size: \+?(-?\d+)%/, label: 'Pack size' },
  { key: 'currency', re: /^More Currency: \+?(-?\d+)%/, label: 'More currency' },
  { key: 'maps', re: /^More Maps: \+?(-?\d+)%/, label: 'More maps' },
  { key: 'scarabs', re: /^More (?:Scarabs|Threads): \+?(-?\d+)%/, label: 'More threads' },
  { key: 'divination', re: /^More Divination Cards: \+?(-?\d+)%/, label: 'More div cards' },
  // PoE2 waystones
  { key: 'waystones', re: /^Waystone Drop Chance: \+?(-?\d+)%/, label: 'Waystone drops' },
  { key: 'magic', re: /^Magic Monsters: \+?(-?\d+)%/, label: 'Magic monsters' },
  { key: 'rare', re: /^Rare Monsters: \+?(-?\d+)%/, label: 'Rare monsters' },
  { key: 'revives', re: /^Revives Available: (\d+)/, label: 'Revives' }
]

export const FARM_GOALS: Record<MapGame, FarmGoal[]> = {
  poe1: [
    { id: 'currency', label: 'Currency', weights: { atlas: 1, rarity: 0.5, pack: 1, currency: 1 }, good: 150, great: 250 },
    { id: 'maps', label: 'Maps & Threads', weights: { atlas: 1, pack: 1, maps: 1, scarabs: 1 }, good: 120, great: 200 },
    { id: 'cards', label: 'Div cards', weights: { atlas: 1, pack: 1, divination: 1 }, good: 120, great: 200 }
  ],
  poe2: [
    { id: 'currency', label: 'Currency', weights: { rarity: 1, pack: 1, rare: 0.5, magic: 0.25 }, good: 100, great: 180 },
    { id: 'waystones', label: 'Waystones', weights: { waystones: 0.5, pack: 1, rare: 0.5 }, good: 120, great: 220 }
  ]
}

function cleanLines (rawText: string): string[] {
  return rawText.split(/\r?\n/)
    .map(l => l.replace(/ \((augmented|implicit|enchant|crafted|fractured|rune|desecrated)\)$/, '').trim())
    .filter(Boolean)
}

// every number the item text has (first match wins)
export function mapNumbers (rawText: string): MapNumber[] {
  const found = new Map<string, MapNumber>()
  for (const line of cleanLines(rawText)) {
    for (const l of LABELS) {
      if (found.has(l.key)) continue
      const m = l.re.exec(line)
      if (m) found.set(l.key, { key: l.key, label: l.label, value: Number(m[1]) })
    }
  }
  return LABELS.filter(l => found.has(l.key)).map(l => found.get(l.key)!)
}

// tiles to show for a goal: the goal's numbers first (0 when missing, flagged),
// then any other number the map has
export function goalTiles (numbers: MapNumber[], goal: FarmGoal): Array<MapNumber & { missing: boolean, wanted: boolean }> {
  const byKey = new Map(numbers.map(n => [n.key, n]))
  const out: Array<MapNumber & { missing: boolean, wanted: boolean }> = []
  for (const key of Object.keys(goal.weights)) {
    const n = byKey.get(key)
    const label = LABELS.find(l => l.key === key)!.label
    out.push({ key, label, value: n?.value ?? 0, missing: !n, wanted: true })
  }
  for (const n of numbers) {
    if (!(n.key in goal.weights)) out.push({ ...n, missing: false, wanted: false })
  }
  return out
}

export type Verdict = 'great' | 'good' | 'low'

export function goalScore (numbers: MapNumber[], goal: FarmGoal): { score: number, verdict: Verdict } {
  let score = 0
  for (const n of numbers) {
    // a pre-3.30 map (Item Quantity, no Atlas Drops) counts its quantity as atlas drops
    const w = goal.weights[n.key] ?? (n.key === 'quantity' && !numbers.some(x => x.key === 'atlas') ? goal.weights.atlas : undefined)
    if (w && n.value > 0) score += n.value * w
  }
  score = Math.round(score)
  return { score, verdict: score >= goal.great ? 'great' : score >= goal.good ? 'good' : 'low' }
}

// reward lines: Valdo's maps ("Reward: …"), Nightmare / vault maps and similar
export function rewardLines (rawText: string): string[] {
  return cleanLines(rawText)
    .filter(l => /^(Reward|Rewards|Vault Reward|Nightmare Reward)s?:/i.test(l) || /^Contains .*Vault/i.test(l))
    .slice(0, 6)
}

// tier from the item text (Map Tier / Waystone Tier)
export function mapTier (rawText: string): number | undefined {
  const m = /^(?:Map|Waystone) Tier: (\d+)/m.exec(rawText)
  return m ? Number(m[1]) : undefined
}
