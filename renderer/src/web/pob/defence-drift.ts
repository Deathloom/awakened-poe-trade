// Deathloom fork (22 Dec idea 18): defence drift warning. When a newly loaded
// version of a build (same build file and item set) has less max hit, effective
// HP, life/ES or resistances than the last one you saw, the Build panel shows one
// line saying what dropped. PoE1 and PoE2 (PoB and PoB-PoE2 give the same stat
// names; a stat a game doesn't have is simply missing). Read from PoB's own
// numbers for the build; nothing is sent anywhere. Pure parts here.
import { gameKey } from '../game-storage'

export const DRIFT_STORE_KEY = 'orbhoarder-local.defence-baseline.v1'
export const DRIFT_PCT_KEY = 'orbhoarder-local.defence-drift-pct.v1'
export const DRIFT_PCT_CHOICES = [0, 5, 10, 20] as const
export const DRIFT_PCT_DEFAULT = 10
// resistances drop by points, not percent: one step per 5% of the threshold
const MAX_BUILDS = 60

export const DEF_STATS: Array<{ stat: string, label: string, res?: boolean }> = [
  { stat: 'Life', label: 'Life' },
  { stat: 'EnergyShield', label: 'Energy shield' },
  { stat: 'TotalEHP', label: 'Effective HP' },
  { stat: 'PhysicalMaximumHitTaken', label: 'Max physical hit' },
  { stat: 'FireMaximumHitTaken', label: 'Max fire hit' },
  { stat: 'ColdMaximumHitTaken', label: 'Max cold hit' },
  { stat: 'LightningMaximumHitTaken', label: 'Max lightning hit' },
  { stat: 'ChaosMaximumHitTaken', label: 'Max chaos hit' },
  { stat: 'FireResist', label: 'Fire res', res: true },
  { stat: 'ColdResist', label: 'Cold res', res: true },
  { stat: 'LightningResist', label: 'Lightning res', res: true },
  { stat: 'ChaosResist', label: 'Chaos res', res: true }
]

export type DefSnap = Record<string, number>
export interface DriftLine { stat: string, label: string, from: number, to: number, res?: boolean }

export function defSnapshot (stats: Record<string, number | undefined> | undefined): DefSnap {
  const out: DefSnap = {}
  for (const d of DEF_STATS) {
    const v = stats?.[d.stat]
    if (typeof v === 'number' && Number.isFinite(v)) out[d.stat] = v
  }
  return out
}

// Resistance threshold in points: 5% threshold → 5 points, 10% → 10, 20% → 20,
// but any drop that takes a capped resist (75+) below 75 always counts.
export function driftLines (prev: DefSnap, next: DefSnap, pct: number): DriftLine[] {
  if (!pct) return []
  const out: DriftLine[] = []
  for (const d of DEF_STATS) {
    const a = prev[d.stat]
    const b = next[d.stat]
    if (a == null || b == null || b >= a) continue
    if (d.res) {
      if (a - b >= pct || (a >= 75 && b < 75)) out.push({ stat: d.stat, label: d.label, from: a, to: b, res: true })
    } else if (a > 0 && (a - b) / a * 100 >= pct) {
      out.push({ stat: d.stat, label: d.label, from: a, to: b })
    }
  }
  return out
}

export function driftKey (build: string | undefined, itemSet: string | undefined): string {
  return `${build ?? ''}\u0001${itemSet ?? ''}`
}

interface Entry { snap: DefSnap, at: number }
export type DriftStore = Record<string, Entry>

export function parseDriftStore (raw: string | null): DriftStore {
  try {
    const v = JSON.parse(raw ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch { return {} }
}

export function putBaseline (store: DriftStore, key: string, snap: DefSnap, at: number): DriftStore {
  const next: DriftStore = { ...store, [key]: { snap, at } }
  const keys = Object.keys(next)
  if (keys.length <= MAX_BUILDS) return next
  const keep = keys.sort((x, y) => next[y].at - next[x].at).slice(0, MAX_BUILDS)
  return Object.fromEntries(keep.map(k => [k, next[k]]))
}

export interface DriftCheck { lines: DriftLine[], store: DriftStore }

// What to show for a newly loaded build: with no drop (or no earlier version) the
// new numbers become the baseline at once; with a drop the old baseline stays until
// the player accepts the new numbers, so the warning stays until then.
export function checkDrift (store: DriftStore, key: string, snap: DefSnap, pct: number, at: number): DriftCheck {
  if (!Object.keys(snap).length) return { lines: [], store }
  const prev = store[key]?.snap
  const lines = prev ? driftLines(prev, snap, pct) : []
  if (lines.length) return { lines, store }
  return { lines, store: putBaseline(store, key, snap, at) }
}

export function fmtDrift (l: DriftLine): string {
  const f = (v: number) => l.res ? `${Math.round(v)}%` : Math.round(v).toLocaleString('en')
  return `${l.label} ${f(l.from)} → ${f(l.to)}`
}

export function driftPct (): number {
  const v = Number(localStorage.getItem(DRIFT_PCT_KEY))
  return (DRIFT_PCT_CHOICES as readonly number[]).includes(v) && localStorage.getItem(DRIFT_PCT_KEY) != null ? v : DRIFT_PCT_DEFAULT
}

export function loadDriftStore (): DriftStore { return parseDriftStore(localStorage.getItem(gameKey(DRIFT_STORE_KEY))) }
export function saveDriftStore (s: DriftStore) { try { localStorage.setItem(gameKey(DRIFT_STORE_KEY), JSON.stringify(s)) } catch {} }
