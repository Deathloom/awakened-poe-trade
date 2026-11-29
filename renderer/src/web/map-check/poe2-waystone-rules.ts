// Deathloom fork (PoE2 wave 5): waystone mods dangerous for your PoE2 build. Pure:
// the active build's profile (PoB-PoE2's saved stats, read from the build file by
// main) and the waystone's mod lines (English client). Rule-of-thumb limits, a guess
// like PoE1's map check. Tested in tests/poe2-market.test.mjs.
import type { BuildMapProfile } from '@ipc/types'

export interface WaystoneWarning {
  mod: string
  reason: string
}

type Elem = 'Fire' | 'Cold' | 'Lightning' | 'Chaos'

const num = (v: unknown): number | undefined => typeof v === 'number' && Number.isFinite(v) ? v : undefined

export function waystoneWarnings (lines: string[], p: BuildMapProfile | null | undefined): WaystoneWarning[] {
  if (!p || num(p.stats.Life) == null) return []
  const s = p.stats
  const stat = (k: string) => num(s[k])
  const life = stat('Life') ?? 0
  const es = stat('EnergyShield') ?? 0
  const pool = Math.max(life, es, 1)
  const res = (e: Elem) => stat(`${e}Resist`)
  const overCaps = (['Fire', 'Cold', 'Lightning'] as const).map(e => stat(`${e}ResistOverCap`)).filter((v): v is number => v != null)
  const minOverCap = overCaps.length === 3 ? Math.min(...overCaps) : undefined
  let weakest: string | undefined
  let lowest = Infinity
  for (const t of ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos']) {
    const v = stat(`${t}MaximumHitTaken`)
    if (v != null && v < lowest) { lowest = v; weakest = t }
  }
  const recoveryHeavy = ((stat('LifeRegenRecovery') ?? stat('LifeRegen') ?? 0) + (stat('LifeLeechGainRate') ?? 0)) / Math.max(life, 1) >= 0.03 ||
    ((stat('EnergyShieldRegenRecovery') ?? stat('EnergyShieldRegen') ?? 0) + (stat('EnergyShieldLeechGainRate') ?? 0)) / Math.max(es, 1) >= 0.03

  const out: WaystoneWarning[] = []
  for (const mod of lines) {
    let m: RegExpExecArray | null
    if ((m = /Monsters deal (\d+)% of Damage as Extra (Fire|Cold|Lightning|Chaos)/i.exec(mod))) {
      const e = (m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()) as Elem
      const r = res(e)
      const capped = e === 'Chaos' ? 0 : 75
      if (r != null && r < capped) out.push({ mod, reason: `your ${e.toLowerCase()} resistance is ${Math.round(r)}%` })
      else if (weakest === e) out.push({ mod, reason: `${e.toLowerCase()} is your weakest hit` })
    } else if ((m = /-(\d+)% maximum Player Resistances/i.exec(mod))) {
      const v = Number(m[1])
      if (minOverCap == null) out.push({ mod, reason: 'over-cap unknown: your resistances may drop below the cap' })
      else if (minOverCap < v) out.push({ mod, reason: `only ${Math.round(minOverCap)}% over the cap, this takes ${v}%` })
    } else if (/Cursed with Elemental Weakness/i.test(mod)) {
      if (minOverCap == null || minOverCap < 30) out.push({ mod, reason: `lowers your resistances; you are ${minOverCap == null ? 'not known to be' : `only ${Math.round(minOverCap)}%`} over the cap` })
    } else if (/less Recovery Rate of Life/i.test(mod)) {
      if (recoveryHeavy) out.push({ mod, reason: 'your build leans on regeneration / leech' })
    } else if (/less Armour, Evasion and Energy Shield/i.test(mod)) {
      if (es >= life && es > 0) out.push({ mod, reason: 'your build is energy shield based' })
    } else if (/less maximum Life and Energy Shield/i.test(mod)) {
      if (pool < 3000) out.push({ mod, reason: `only ${Math.round(pool)} life / energy shield` })
    } else if (/less Cooldown Recovery Rate/i.test(mod)) {
      if ((stat('Cooldown') ?? 0) > 0) out.push({ mod, reason: 'your main skill has a cooldown' })
    }
  }
  return out
}
