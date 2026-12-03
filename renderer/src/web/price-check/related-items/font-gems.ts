// Deathloom fork (W10 Lab gems, idea from guybnd/woke-poe-trade, MIT; own
// rewrite): the Labyrinth's Divine Font can turn a skill gem into one of its
// transfigured versions. For the checked gem, list every version with its
// poe.ninja price, so you know which one to pick (or whether to bother).
// Pure logic; prices come in through `price` (poe.ninja only).

export interface FontRow {
  name: string
  chaos: number | null
  // the price is for level 1 because poe.ninja has none at the checked level/quality
  fallback: boolean
  // the gem that was checked
  current: boolean
}

export type GemPrice = (name: string, variant: string | undefined) => number | null

// poe.ninja's plainest variant of a gem
export const PLAIN_VARIANT = '1'

function priceOf (name: string, variant: string | undefined, price: GemPrice): { chaos: number | null, fallback: boolean } {
  const exact = price(name, variant)
  if (exact != null && exact > 0) return { chaos: exact, fallback: false }
  if (variant === PLAIN_VARIANT) return { chaos: null, fallback: false }
  const plain = price(name, PLAIN_VARIANT)
  return plain != null && plain > 0 ? { chaos: plain, fallback: true } : { chaos: null, fallback: false }
}

// `normal`: the gem the font transforms; `versions`: its transfigured gems;
// `checked`: the gem name that was price checked (normal or one of the versions)
export function fontRows (normal: string, versions: readonly string[], checked: string, variant: string | undefined, price: GemPrice): FontRow[] {
  const names = [normal, ...versions.filter(v => v !== normal)]
  if (names.length < 2) return []
  return names
    .map(name => ({ name, ...priceOf(name, variant, price), current: name === checked }))
    .sort((a, b) => (b.chaos ?? -1) - (a.chaos ?? -1) || a.name.localeCompare(b.name))
}

// best transfigured version and how much more it is worth than the normal gem
export function fontBest (rows: readonly FontRow[], normal: string): { name: string, gain: number | null } | null {
  const best = rows.find(r => r.name !== normal && r.chaos != null)
  if (!best) return null
  const base = rows.find(r => r.name === normal)?.chaos
  return { name: best.name, gain: base != null ? best.chaos! - base : null }
}
