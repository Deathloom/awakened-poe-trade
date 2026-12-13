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

// Deathloom fork (map worth-running score, 4 Dec 2026): one 0-100 score and a
// verdict that weigh the reward (the farming goal's weighted total above) against
// danger for the active build (its "can't run" list, your own deadly / warning
// marks, and the PoB-stat guesses). Every point is explained in `reasons`.
export interface MapDanger {
  // a build was checked (PoB stats or a "can't run" list); false = danger unknown
  checked: boolean
  // on the build's "can't run" list, or marked deadly by you
  cantRun: string[]
  // dangerous for the build (PoB guess) or marked as a warning by you
  risky: Array<{ mod: string, reason: string }>
}

export type WorthVerdict = 'run' | 'care' | 'low' | 'skip'

export interface WorthResult {
  score: number
  verdict: WorthVerdict
  label: string
  reasons: string[]
}

export const RISKY_PENALTY = 15
const RISKY_MAX = 45
const REWARD_LINE_BONUS = 10

export function worthRunning (numbers: MapNumber[], goal: FarmGoal, danger?: MapDanger | null, rewards: string[] = []): WorthResult {
  const reasons: string[] = []
  const g = goalScore(numbers, goal)
  // the goal's "great" total = 80 points, so a great map with nothing risky lands at 80+
  const reward = Math.min(100, Math.round(g.score / goal.great * 80))
  reasons.push(`Reward for ${goal.label}: ${reward} pts (weighted total ${g.score}; good at ${goal.good}, great at ${goal.great})`)
  const wanted = numbers.filter(n => (n.key in goal.weights || (n.key === 'quantity' && 'atlas' in goal.weights)) && n.value > 0)
  if (wanted.length) reasons.push(`Counts: ${wanted.map(n => `${n.label} +${n.value}%`).join(', ')}`)
  let score = reward
  if (rewards.length) {
    score += REWARD_LINE_BONUS
    reasons.push(`+${REWARD_LINE_BONUS} for its reward line`)
  }
  const cantRun = danger?.cantRun ?? []
  const risky = danger?.risky ?? []
  if (risky.length) {
    const pen = Math.min(RISKY_MAX, risky.length * RISKY_PENALTY)
    score -= pen
    reasons.push(`−${pen} for ${risky.length} risky mod${risky.length > 1 ? 's' : ''}:`)
    for (const r of risky) reasons.push(`  · ${r.mod} (${r.reason})`)
  }
  if (cantRun.length) {
    reasons.push(`Can't run (score capped at 0): ${cantRun.join('; ')}`)
    score = 0
  }
  if (!danger) reasons.push('Danger for your build not checked here: see the map check')
  else if (!danger.checked) reasons.push('No build loaded: danger not checked (Build → Gear, gems and tree → Switch build)')
  score = Math.max(0, Math.min(100, score))

  let verdict: WorthVerdict
  let label: string
  if (cantRun.length) {
    verdict = 'skip'
    label = 'Skip it'
  } else if (score >= 60 && !risky.length) {
    verdict = 'run'
    label = 'Run it'
  } else if (score >= 40) {
    verdict = 'care'
    label = risky.length ? 'Worth it, play careful' : 'Worth running'
  } else {
    verdict = 'low'
    label = risky.length ? 'Not worth the risk' : 'Low reward'
  }
  return { score, verdict, label, reasons }
}
