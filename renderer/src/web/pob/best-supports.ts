// Deathloom fork (backlog #35): PoE2 best support gems in Build → Gems. Path of Building
// tries each support gem that fits a skill group and returns the ones that raise its DPS;
// this turns the groups and the reply into what the panel shows. Pure (tested in
// tests/best-supports.test.mjs).
import type { PobSocketGroup, PobSupportsReply } from '@ipc/types'

export interface SupportGroupChoice { index: number, label: string, main: boolean }

// groups with an active skill gem, the main group first ("Fireball (main)")
export function supportGroups (groups: PobSocketGroup[] | null | undefined): SupportGroupChoice[] {
  const out: SupportGroupChoice[] = []
  for (const g of groups ?? []) {
    if (!g.enabled || g.source) continue
    const active = g.gems.find(x => !x.support && x.enabled)
    if (!active) continue
    const name = g.label?.trim() || active.name
    out.push({ index: g.index, label: g.main ? `${name} (main)` : name, main: g.main === true })
  }
  return out.sort((a, b) => Number(b.main) - Number(a.main))
}

export interface SupportRow {
  name: string
  // DPS gain in %, or null when the skill had no DPS before
  gainPct: number | null
  lineage: boolean
  usedElsewhere: boolean
  // other stats the support lowers ("Mana −12%")
  costs: string[]
}

const STAT_DPS = new Set(['CombinedDPS', 'FullDPS', 'MinionDPS'])
// pools read best as a %, resistances and attributes as points
const AS_PCT = new Set(['Life', 'EnergyShield', 'Mana', 'TotalEHP'])

export function supportRows (reply: PobSupportsReply | null | undefined): SupportRow[] {
  if (!reply) return []
  return reply.options.map(o => {
    const gainPct = o.pct ?? (o.old > 0 ? (o.new / o.old - 1) * 100 : null)
    const costs = (o.summary ?? [])
      .filter(s => !STAT_DPS.has(s.stat) && s.diff < 0)
      .map(s => `${s.label} ${AS_PCT.has(s.stat) && s.pct != null ? fmtPct(s.pct) : `−${Math.abs(Math.round(s.diff))}`}`)
    return { name: o.name, gainPct, lineage: o.lineage === true, usedElsewhere: o.usedElsewhere === true, costs }
  })
}

// "+12%", "+3.4%", "−5%"
export function fmtPct (v: number): string {
  const n = Math.abs(v) >= 10 ? Math.round(v).toString() : v.toFixed(1)
  return v >= 0 ? `+${n}%` : `−${n.replace('-', '')}%`
}

export function statLabel (stat: PobSupportsReply['stat']): string {
  return stat === 'MinionDPS' ? 'minion DPS' : 'DPS'
}
