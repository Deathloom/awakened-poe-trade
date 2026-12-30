// Deathloom fork (W3, mod tier detail): every tier of a hovered prefix/suffix
// for the item's base, with the item level each needs. Data comes from the game
// files via RePoE (tools/gen-mod-tiers.mjs). Idea credit: guybnd/woke-poe-trade
// (MIT); our own rewrite.
import { shallowReactive } from 'vue'

export interface TierData {
  v: number
  source: string
  types: string[]
  // [affix name, 0 prefix / 1 suffix, type index, required level, text]
  mods: Array<[string, number, number, number, string]>
  classes: number[][]
  // v2: spawn weight of each mod of a class (same order). PoE1 only; PoE2's game
  // files don't carry real weights.
  weights?: number[][]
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
  // Spawn weight on this base, and roughly how rare it is: about 1 in `oneIn`
  // prefix (or suffix) rolls on this base at the item's level. PoE1 only.
  weight?: number
  oneIn?: number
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
  const weights = data.weights?.[cls]
  const weightOf = new Map<TierData['mods'][number], number>(weights ? inClass.map((m, i) => [m, weights[i]]) : [])
  // All prefixes (or suffixes) this base can roll at the item's level.
  const pool = inClass.reduce((sum, m) =>
    (m[1] === gen && (itemLevel == null || m[3] <= itemLevel)) ? sum + (weightOf.get(m) ?? 0) : sum, 0)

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
    tooHigh: itemLevel != null && m[3] > itemLevel,
    ...rarity(weightOf.get(m), pool, itemLevel != null && m[3] > itemLevel)
  }))
}

function rarity (weight: number | undefined, pool: number, tooHigh: boolean): Pick<TierRow, 'weight' | 'oneIn'> {
  if (!weight) return {}
  if (tooHigh || !pool) return { weight }
  return { weight, oneIn: Math.max(1, Math.round(pool / weight)) }
}

const loads = new Map<string, Promise<TierData | null>>()

// ---- idea D2 (30 Dec 2026): which game version the tiers come from ----------------------------
// The newest patch each game is on (major.minor). Raise it on patch day (tools/patch-day.mjs).
export const GAME_PATCH = { poe1: '3.30', poe2: '1.0' } as const
// source line of the tier data in use ("RePoE 3.30.0.6"), set once loaded
export const tierSource = shallowReactive<{ poe1: string, poe2: string }>({ poe1: '', poe2: '' })

const majorMinor = (v: string) => (/(\d+)\.(\d+)/.exec(v) ?? []).slice(1, 3).map(Number)
export function tierSourceNote (game: 'poe1' | 'poe2', source: string): { text: string, stale: boolean } | null {
  const m = /([0-9]+(?:\.[0-9]+)+)/.exec(source)
  if (!m) return null
  const [dMaj, dMin] = majorMinor(m[1])
  const [gMaj, gMin] = majorMinor(GAME_PATCH[game])
  const stale = dMaj < gMaj || (dMaj === gMaj && dMin < gMin)
  return {
    text: stale ? `Tiers from game data ${m[1]}, older than patch ${GAME_PATCH[game]}: they may be out of date` : `Tiers from game data ${m[1]}`,
    stale
  }
}

async function getJson (url: string): Promise<TierData> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(String(r.status))
  const data = await r.json() as TierData
  if (!data || !Array.isArray(data.classes) || typeof data.bases !== 'object') throw new Error('bad data')
  return data
}

// The copy the app refreshed after a game patch (ModTierUpdater in the main
// process, served under /live-data/), else the one bundled with the release.
export function loadModTiers (game: 'poe1' | 'poe2'): Promise<TierData | null> {
  let job = loads.get(game)
  if (!job) {
    const file = game === 'poe2' ? 'data/poe2/mod-tiers.json' : 'data/mod-tiers.json'
    const mine: Promise<TierData | null> = getJson(`${import.meta.env.BASE_URL}live-data/mod-tiers-${game}.json`)
      .catch(() => getJson(`${import.meta.env.BASE_URL}${file}`))
      .then(d => { tierSource[game] = typeof d.source === 'string' ? d.source : ''; return d })
      // A failed read is tried again on the next hover.
      .catch(() => { if (loads.get(game) === mine) loads.delete(game); return null })
    job = mine
    loads.set(game, job)
  }
  return job
}
