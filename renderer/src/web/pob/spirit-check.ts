// Deathloom fork (22 Dec idea 22): Spirit check for PoE2 builds (Gems tab). Spirit
// used and free come from PoB-PoE2's own numbers for the build (Spirit and
// SpiritUnreserved, which already count supports and gear); the cost of each
// skill comes from PoB-PoE2's skill data (poe2-spirit-costs.json, made by
// tools/gen-spirit-costs.mjs). PoE2 only: PoE1 has no Spirit. Pure parts here.
import data from './poe2-spirit-costs.json'

export type SpiritCost = number | number[]
export const SPIRIT_COSTS: Record<string, SpiritCost> = (data as { costs: Record<string, SpiritCost> }).costs
// Spirit stat ids on the PoE2 trade site ("# to Spirit": prefix on gear, implicit on sceptres)
export const SPIRIT_STAT_IDS = ['explicit.stat_3981240776', 'implicit.stat_3981240776']
export const FIT_LEVEL = 20

export function costAt (cost: SpiritCost, level = FIT_LEVEL): number {
  if (typeof cost === 'number') return cost
  const i = Math.min(Math.max(1, Math.round(level)), cost.length) - 1
  return cost[i] ?? cost[cost.length - 1] ?? 0
}

interface Group { enabled: boolean, gems: Array<{ name: string, level?: number, enabled: boolean }> }
export interface SpiritSkill { name: string, level?: number, cost: number }

// Skills in the build that reserve Spirit (enabled gems in enabled groups), dearest first
export function spiritSkills (groups: Group[] | null | undefined, costs: Record<string, SpiritCost> = SPIRIT_COSTS): SpiritSkill[] {
  const out: SpiritSkill[] = []
  for (const g of groups ?? []) {
    if (!g.enabled) continue
    for (const gem of g.gems) {
      const c = gem.enabled ? costs[gem.name] : undefined
      if (c != null) out.push({ name: gem.name, level: gem.level, cost: costAt(c, gem.level ?? FIT_LEVEL) })
    }
  }
  return out.sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name))
}

export interface SpiritState { total: number, free: number, used: number }

export function spiritState (stats: Record<string, number | undefined> | undefined): SpiritState | null {
  const total = stats?.Spirit
  if (typeof total !== 'number' || !Number.isFinite(total)) return null
  const free = typeof stats?.SpiritUnreserved === 'number' ? stats.SpiritUnreserved : total
  return { total, free, used: total - free }
}

export interface FitResult { cost: number, fits: boolean, need: number, drop: SpiritSkill[] }

// Can one more skill fit? If not: how much Spirit is missing, and which single
// skill now in the build would free enough if dropped (cheapest first, up to 3).
export function fitOne (state: SpiritState, cost: number, skills: SpiritSkill[]): FitResult {
  const need = Math.max(0, cost - state.free)
  const drop = need > 0 ? skills.filter(s => s.cost >= need).sort((a, b) => a.cost - b.cost).slice(0, 3) : []
  return { cost, fits: need === 0, need, drop }
}

// Skills you could add: every Spirit skill PoB-PoE2 knows that the build doesn't have
export function addableSkills (skills: SpiritSkill[], costs: Record<string, SpiritCost> = SPIRIT_COSTS): string[] {
  const have = new Set(skills.map(s => s.name))
  return Object.keys(costs).filter(n => !have.has(n)).sort((a, b) => a.localeCompare(b))
}

// PoE2 trade search: any item with at least `need` Spirit (as a prefix or a sceptre's
// implicit), instant buyout, cheapest first
export function spiritTradeQuery (need: number) {
  return {
    query: {
      status: { option: 'securable' },
      stats: [{ type: 'count', value: { min: 1 }, filters: SPIRIT_STAT_IDS.map(id => ({ id, value: { min: Math.ceil(need) } })) }]
    },
    sort: { price: 'asc' }
  }
}
