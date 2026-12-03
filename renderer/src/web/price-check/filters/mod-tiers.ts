// Deathloom fork (W3, mod tier detail): every tier of a hovered prefix/suffix
// for the item's base, with the item level each needs. Data comes from the game
// files via RePoE (tools/gen-mod-tiers.mjs). Idea credit: guybnd/woke-poe-trade
// (MIT); our own rewrite.

export interface TierData {
  v: number
  source: string
  types: string[]
  // [affix name, 0 prefix / 1 suffix, type index, required level, text]
  mods: Array<[string, number, number, number, string]>
  classes: number[][]
  bases: Record<string, number>
}

export interface TierRow {
  tier: number
  name: string
  level: number
  text: string
  // This item's own tier.
  current: boolean
  // Needs a higher item level than this item has.
  tooHigh: boolean
}

export interface TierModInfo {
  name?: string
  generation?: string
  tier?: number
}

export function tierLadder (
  data: TierData,
  baseName: string | undefined,
  info: TierModInfo,
  itemLevel?: number
): TierRow[] | null {
  if (!baseName || !info.name) return null
  if (info.generation !== 'prefix' && info.generation !== 'suffix') return null
  const cls = data.bases[baseName]
  if (cls == null) return null
  const gen = info.generation === 'prefix' ? 0 : 1
  const inClass = data.classes[cls].map(i => data.mods[i])

  const ladderOf = (type: number) => inClass
    .filter(m => m[1] === gen && m[2] === type)
    // Best first. Equal levels keep data order.
    .sort((a, b) => b[3] - a[3])

  // Same affix name can sit in more than one family; prefer the family where
  // the game's tier number lines up.
  const candidates = inClass.filter(m => m[1] === gen && m[0] === info.name)
  if (!candidates.length) return null
  let picked: { ladder: typeof inClass, at: number, ascending: boolean } | null = null
  for (const cand of candidates) {
    const ladder = ladderOf(cand[2])
    const at = ladder.indexOf(cand)
    if (info.tier == null) { picked ??= { ladder, at, ascending: false }; continue }
    // PoE1 numbers tiers from the best (T1 = top); PoE2 from the lowest.
    if (at + 1 === info.tier) { picked = { ladder, at, ascending: false }; break }
    if (ladder.length - at === info.tier) { picked = { ladder, at, ascending: true }; break }
    picked ??= { ladder, at, ascending: false }
  }
  if (!picked || picked.ladder.length < 2) return null

  const { ladder, at, ascending } = picked
  return ladder.map((m, i) => ({
    tier: ascending ? ladder.length - i : i + 1,
    name: m[0],
    level: m[3],
    text: m[4],
    current: i === at,
    tooHigh: itemLevel != null && m[3] > itemLevel
  }))
}

const loads = new Map<string, Promise<TierData | null>>()

export function loadModTiers (game: 'poe1' | 'poe2'): Promise<TierData | null> {
  let job = loads.get(game)
  if (!job) {
    const file = game === 'poe2' ? 'data/poe2/mod-tiers.json' : 'data/mod-tiers.json'
    const mine: Promise<TierData | null> = fetch(`${import.meta.env.BASE_URL}${file}`)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<TierData> })
      // A failed read is tried again on the next hover.
      .catch(() => { if (loads.get(game) === mine) loads.delete(game); return null })
    job = mine
    loads.set(game, job)
  }
  return job
}
