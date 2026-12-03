// Deathloom fork (W6 rest, 3 Dec; idea from guybnd/woke-poe-trade, MIT; own rewrite):
// Harvest's Horticrafting station can change an essence, fossil, catalyst or
// Delirium Orb into a different random one of its kind. Is that worth it for the
// one you hold? poe.ninja prices only; GGG publishes no weights, so the average
// treats every outcome as equally likely, and the lifeforce cost isn't counted.
// PoE1 only (PoE2 has no Harvest). Pure logic.

export interface SwapListing {
  ns: string
  name: string
  // poe.ninja category slug (essences, fossils, currency, delirium-orbs…)
  category: string
  chaos: number
}

export interface SwapGroup {
  id: 'essence' | 'fossil' | 'catalyst' | 'delirium'
  label: string
}

const ESSENCE = /^(Whispering|Muttering|Weeping|Wailing|Screaming|Shrieking|Deafening) Essence of /

interface Rule extends SwapGroup {
  category: string
  is: (name: string) => boolean
  // narrows the pool to what this item can turn into
  sameKind?: (own: string, other: string) => boolean
}

const RULES: Rule[] = [
  {
    id: 'essence',
    label: 'essence of the same tier',
    category: 'essences',
    is: name => ESSENCE.test(name),
    sameKind: (own, other) => own.split(' ')[0] === other.split(' ')[0]
  },
  { id: 'fossil', label: 'fossil', category: 'fossils', is: name => / Fossil$/.test(name) },
  { id: 'catalyst', label: 'catalyst', category: 'currency', is: name => / Catalyst$/.test(name) && !name.startsWith('Tainted ') },
  { id: 'delirium', label: 'Delirium Orb', category: 'delirium-orbs', is: name => / Delirium Orb$/.test(name) }
]

export function swapGroupOf (name: string): SwapGroup | null {
  const rule = RULES.find(r => r.is(name))
  return rule ? { id: rule.id, label: rule.label } : null
}

export interface HarvestSwap {
  group: SwapGroup
  own: number | null
  // over the other kinds it can turn into
  average: number
  best: { name: string, chaos: number }
  worst: { name: string, chaos: number }
  kinds: number
  // average minus what you hold (null when your own isn't priced)
  gain: number | null
}

export function harvestSwap (name: string, listings: readonly SwapListing[]): HarvestSwap | null {
  const rule = RULES.find(r => r.is(name))
  if (!rule) return null
  const pool = new Map<string, number>()
  let own: number | null = null
  for (const l of listings) {
    if (l.ns !== 'ITEM' || l.category !== rule.category || !rule.is(l.name)) continue
    if (!Number.isFinite(l.chaos) || l.chaos <= 0) continue
    if (l.name === name) { own = own == null ? l.chaos : Math.min(own, l.chaos); continue }
    if (rule.sameKind && !rule.sameKind(name, l.name)) continue
    const prev = pool.get(l.name)
    pool.set(l.name, prev == null ? l.chaos : Math.min(prev, l.chaos))
  }
  if (pool.size < 2) return null
  const rows = [...pool].map(([name, chaos]) => ({ name, chaos })).sort((a, b) => b.chaos - a.chaos)
  const average = rows.reduce((s, r) => s + r.chaos, 0) / rows.length
  return {
    group: { id: rule.id, label: rule.label },
    own,
    average,
    best: rows[0],
    worst: rows[rows.length - 1],
    kinds: rows.length,
    gain: own == null ? null : average - own
  }
}
