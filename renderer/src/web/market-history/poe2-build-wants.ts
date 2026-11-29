// Deathloom fork (PoE2 wave 5): Shopping from your PoE2 build. The build's uniques
// (gear, flasks/charms, jewels; not weapon swap) that you haven't ticked as "got it"
// in Build → Gear, matched to poe.ninja's PoE2 unique prices by name. Rares and gems
// stay manual: rares have no poe.ninja price, PoE2 skill gems come from uncut gems.
// Pure: tested in tests/poe2-market.test.mjs.
import type { PobGearItem } from '@ipc/types'
import type { NinjaListing } from '@/web/background/Prices'
import { gearItemId, type GearOwned } from '../pob/build-progress'

export interface BuildWants {
  // poe.ninja listings to put on the Shopping list (one per unique: the build's base, else the cheapest)
  add: NinjaListing[]
  // uniques without a poe.ninja price (still on the build, not added)
  noPrice: string[]
  // ticked as "got it" in Build → Gear
  owned: number
}

export function poe2BuildWants (items: PobGearItem[], owned: GearOwned[string] | undefined, listings: NinjaListing[]): BuildWants {
  const out: BuildWants = { add: [], noPrice: [], owned: 0 }
  const seen = new Set<string>()
  for (const it of items) {
    if (it.group === 'swap' || it.rarity !== 'Unique') continue
    const name = (it.title || it.name || '').trim()
    if (!name) continue
    if (owned?.[it.slot] === gearItemId(it)) { out.owned += 1; continue }
    const k = name.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    const hits = listings.filter(l => l.ns === 'UNIQUE' && l.name.toLowerCase() === k)
    if (!hits.length) { out.noPrice.push(name); continue }
    // the build's own base when poe.ninja lists bases apart, else the cheapest
    const base = (it.baseName ?? '').toLowerCase()
    const own = hits.find(l => (l.variant ?? '').toLowerCase() === base)
    out.add.push(own ?? hits.reduce((a, b) => (b.chaos < a.chaos ? b : a)))
  }
  return out
}
