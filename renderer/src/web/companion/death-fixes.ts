// Deathloom fork (backlog #17, 11 Dec 2026): the death recap's fix list. From the
// active build's stats as last saved in Path of Building (the same profile Boss
// readiness and the map check use), name the gaps most likely to have killed you
// and the cheapest way to close each: capped resistances first (a bench craft or a
// cheap rare), then chaos resistance, then the smallest hit you can take. Mods of
// the map you checked before the death move the matching gap to the top.
// The game's log doesn't say what killed you, so this is a best guess and says so.
// Pure: tests/death-fixes.test.mjs.
import type { Game } from '@ipc/game'

export interface DeathFix {
  // 'Fire resistance 58%'
  gap: string
  // what to do about it
  fix: string
  // the map you checked had a mod about this
  fromMap: boolean
}

type Ele = 'Fire' | 'Cold' | 'Lightning'
type Hit = Ele | 'Physical' | 'Chaos'
const ELES: Ele[] = ['Fire', 'Cold', 'Lightning']
const HITS: Hit[] = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos']
export const RES_CAP = 75
// rule of thumb (a guess, not GGG data): a hit you should survive in endgame maps
export const MAP_MAX_HIT: Record<Game, number> = { poe1: 5000, poe2: 4000 }

const num = (v: unknown): number | undefined => typeof v === 'number' && Number.isFinite(v) ? v : undefined

// which damage a map mod makes you take ('Monsters deal 90% extra Physical Damage
// as Fire' is fire). Mods about monsters' own defences or ailment immunity
// ('cannot be Shocked', '+40% Elemental Resistances', reflect) aren't damage you take.
const NOT_TAKEN = /cannot be|immune|avoid|reflect|monsters have .*resist|damage reduction|monsters take/i
export function mapTypes (risky: readonly string[]): Set<Hit | 'Elemental'> {
  const out = new Set<Hit | 'Elemental'>()
  for (const t of risky) {
    const s = t.toLowerCase()
    if (/players have .*maximum (all )?(elemental )?resistances|players have .*less (all )?resistances/.test(s)) out.add('Elemental')
    if (NOT_TAKEN.test(s)) continue
    const as = /\bas (fire|cold|lightning|chaos)\b/.exec(s)
    if (as) { out.add((as[1][0].toUpperCase() + as[1].slice(1)) as Hit); continue }
    if (/\bfire damage|burning|ignite/.test(s)) out.add('Fire')
    if (/\bcold damage|freeze/.test(s)) out.add('Cold')
    if (/lightning damage|shock/.test(s)) out.add('Lightning')
    if (/elemental damage/.test(s)) out.add('Elemental')
    if (/\bchaos damage|poison|wither/.test(s)) out.add('Chaos')
    if (/physical damage|bleed/.test(s)) out.add('Physical')
  }
  return out
}

// rounded down: a value under a bar never reads as the bar itself
function fmtHit (n: number): string {
  return n >= 1000 ? `${Math.floor(n / 100) / 10}k` : String(Math.floor(n))
}

interface Ranked extends DeathFix { score: number }

// stats: PoB PlayerStat values; risky: texts of the dangerous mods of the map you
// checked (empty when none); inMap: died in a map (the max-hit bar is for maps)
export function deathFixes (stats: Record<string, number | undefined> | null | undefined, game: Game, risky: readonly string[], inMap: boolean, max = 3): DeathFix[] {
  if (!stats) return []
  const s = (k: string) => num(stats[k])
  const types = mapTypes(risky)
  const out: Ranked[] = []

  for (const e of ELES) {
    const v = s(`${e}Resist`)
    if (v == null || v >= RES_CAP) continue
    const fromMap = types.has(e) || types.has('Elemental')
    const need = Math.ceil(RES_CAP - v)
    const flask = game === 'poe2' ? `a ${e.toLowerCase()} resistance charm` : `a ${e === 'Fire' ? 'Ruby' : e === 'Cold' ? 'Sapphire' : 'Topaz'} Flask`
    out.push({
      gap: `${e} resistance ${Math.floor(v)}%`,
      fix: `+${need}% to reach ${RES_CAP}%: ${game === 'poe2' ? 'a cheap rare or a rune' : 'bench craft on a free suffix or a cheap rare'}; ${flask} meanwhile.`,
      fromMap,
      // a resistance under the cap is the cheapest fix: always near the top
      score: 100 + need + (fromMap ? 200 : 0)
    })
  }

  const chaos = s('ChaosResist')
  if (chaos != null && chaos < 0) {
    const fromMap = types.has('Chaos')
    out.push({
      gap: `Chaos resistance ${Math.min(-1, Math.floor(chaos))}%`,
      fix: `+${Math.ceil(-chaos)}% to reach 0%: ${game === 'poe2' ? 'a ring, amulet, belt or rune with it' : 'jewellery or a belt (bench craft), or an Amethyst Flask'}.`,
      fromMap,
      score: 60 + Math.min(60, -chaos) + (fromMap ? 200 : 0)
    })
  }

  if (inMap) {
    const bar = MAP_MAX_HIT[game]
    const hits = HITS.map(t => ({ t, v: s(`${t}MaximumHitTaken`) })).filter((x): x is { t: Hit, v: number } => x.v != null)
    const worst = hits.length ? hits.reduce((a, b) => b.v < a.v ? b : a) : undefined
    if (worst && worst.v < bar) {
      const fromMap = types.has(worst.t) || (worst.t !== 'Physical' && worst.t !== 'Chaos' && types.has('Elemental'))
      const extra = worst.t === 'Physical'
        ? (game === 'poe2' ? 'armour or evasion on gear' : 'armour, a Granite Flask or more physical damage reduction')
        : worst.t === 'Chaos' ? 'chaos resistance or energy shield' : `${worst.t.toLowerCase()} resistance over the cap`
      out.push({
        gap: `Biggest ${worst.t.toLowerCase()} hit you survive: ${fmtHit(worst.v)}`,
        fix: `Aim for ${fmtHit(bar)}+ in maps (rule of thumb): more life or energy shield, or ${extra}. Build → Progress → Upgrade finder ranks gear by gain per chaos.`,
        fromMap,
        score: 50 + Math.round(50 * (1 - worst.v / bar)) + (fromMap ? 200 : 0)
      })
    }
  }

  return out.sort((a, b) => b.score - a.score).slice(0, max).map(({ gap, fix, fromMap }) => ({ gap, fix, fromMap }))
}
