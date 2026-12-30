// Deathloom fork (30 Dec 2026, idea D8): a weapon's damage per second as one line to copy for
// trade chat or Discord, from the item text the price check read (as it is now, not at 20%
// quality). Pure: tests/weapon-dps.test.mjs.

export interface WeaponNumbers {
  // average damage per hit of each kind (the parser's weaponPHYSICAL etc.)
  phys?: number
  ele?: number
  chaos?: number
  aps?: number
}

export function weaponDps (w: WeaponNumbers): { pdps: number, edps: number, cdps: number, total: number } | null {
  if (!(w.aps! > 0)) return null
  const pdps = (w.phys ?? 0) * w.aps!
  const edps = (w.ele ?? 0) * w.aps!
  const cdps = (w.chaos ?? 0) * w.aps!
  const total = pdps + edps + cdps
  return total > 0 ? { pdps, edps, cdps, total } : null
}

const r = (n: number) => Math.round(n).toLocaleString('en')
export function weaponDpsText (name: string, d: NonNullable<ReturnType<typeof weaponDps>>): string {
  const parts = [`${r(d.total)} DPS`]
  if (d.pdps > 0) parts.push(`${r(d.pdps)} pDPS`)
  if (d.edps > 0) parts.push(`${r(d.edps)} eDPS`)
  if (d.cdps > 0) parts.push(`${r(d.cdps)} chaos DPS`)
  return `${name}: ${parts.join(', ')}`
}
