// Deathloom fork (22 Dec idea 31): your best drops this league. Each drop you count
// in Mapping → This session (drop counter) with a poe.ninja price is kept here when
// it is one of your top 10 by value for the league (per game, this PC). Friends →
// Group can share your top 5 with your build-sharing group (opt-in, off by default).
// Value in the game's own unit (chaos PoE1, exalted PoE2) at the time of the drop.
import { gameKey } from '../game-storage'

export const BEST_DROPS_KEY = 'orbhoarder-local.best-drops.v1'
export const BEST_KEEP = 10
export const BEST_SHARE = 5

export interface BestDrop { name: string, value: number, count: number, at: number }
export interface BestDrops { league: string, drops: BestDrop[] }

// eslint-disable-next-line no-control-regex
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 60)

export function parseBestDrops (raw: string | null): BestDrops {
  try {
    const v = JSON.parse(raw ?? 'null')
    if (!v || typeof v.league !== 'string' || !Array.isArray(v.drops)) return { league: '', drops: [] }
    const drops = (v.drops as unknown[]).flatMap((d): BestDrop[] => {
      const x = d as Partial<BestDrop>
      return typeof x?.name === 'string' && typeof x.value === 'number' && Number.isFinite(x.value) && x.value > 0
        ? [{ name: clean(x.name), value: x.value, count: Math.max(1, Math.floor(Number(x.count) || 1)), at: Number(x.at) || 0 }]
        : []
    })
    return { league: v.league, drops: drops.slice(0, BEST_KEEP) }
  } catch { return { league: '', drops: [] } }
}

// A counted drop: same item again raises its count (and keeps its best value); a
// new league starts the list over. Only the top BEST_KEEP by value stay.
export function addBestDrop (b: BestDrops, league: string, name: string, value: number, at: number): BestDrops {
  const n = clean(name)
  if (!n || !Number.isFinite(value) || value <= 0 || !league) return b
  const base = b.league === league ? b.drops : []
  const i = base.findIndex(d => d.name === n)
  const drops = i >= 0
    ? base.map((d, j) => j === i ? { ...d, value: Math.max(d.value, value), count: d.count + 1, at } : d)
    : [...base, { name: n, value, count: 1, at }]
  return { league, drops: drops.sort((x, y) => y.value - x.value || y.at - x.at).slice(0, BEST_KEEP) }
}

// An undo in the counter (−1): one fewer of that drop; gone at zero
export function takeBestDrop (b: BestDrops, league: string, name: string): BestDrops {
  if (b.league !== league) return b
  const n = clean(name)
  return { league, drops: b.drops.flatMap(d => d.name !== n ? [d] : d.count > 1 ? [{ ...d, count: d.count - 1 }] : []) }
}

export function loadBestDrops (): BestDrops { return parseBestDrops(localStorage.getItem(gameKey(BEST_DROPS_KEY))) }
export function saveBestDrops (b: BestDrops) { try { localStorage.setItem(gameKey(BEST_DROPS_KEY), JSON.stringify(b)) } catch {} }
