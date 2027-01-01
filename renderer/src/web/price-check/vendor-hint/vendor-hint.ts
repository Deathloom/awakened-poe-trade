// Deathloom fork (1 Jan 2027, idea D4): a vendor recipe hint on the price check, shown only
// when selling the item to a vendor pays more than poe.ninja says the item itself is worth.
// PoE1 only (PoE2's vendor recipes are different). Recipes checked against poedb's vendor
// recipe list (see web/companion/vendor-recipes.ts); re-check at each league start.
// Pure; tested in tests/vendor-hint.test.mjs.

export interface VendorHintItem {
  category?: string
  quality?: number
  linked?: number
  isCorrupted?: boolean
  isMirrored?: boolean
  name: string
}

export interface VendorHint { give: string, get: string, count: number, currency: string, value: number }

// chaos price of a currency by name, or undefined when poe.ninja has none
export type PriceOf = (name: string) => number | undefined

// below this the hint is noise
export const MIN_CHAOS = 2

export function vendorHint (item: VendorHintItem, priceOf: PriceOf): VendorHint | null {
  let hint: Omit<VendorHint, 'value'> | null = null
  if (item.linked === 6) {
    hint = { give: 'this 6-linked item', get: '20 Orbs of Fusing', count: 20, currency: 'Orb of Fusing' }
  } else if (item.category === 'Gem' && item.quality === 20 && !item.isCorrupted) {
    hint = { give: 'this 20% quality gem', get: "1 Gemcutter's Prism", count: 1, currency: "Gemcutter's Prism" }
  } else if (item.category === 'Flask' && item.quality === 20) {
    hint = { give: 'this 20% quality flask', get: "1 Glassblower's Bauble", count: 1, currency: "Glassblower's Bauble" }
  }
  if (!hint || item.isMirrored) return null
  const each = priceOf(hint.currency)
  if (each == null) return null
  const value = each * hint.count
  if (value < MIN_CHAOS) return null
  // profitable only: when poe.ninja prices the item itself, the recipe must pay more
  const own = priceOf(item.name)
  if (own != null && own >= value) return null
  return { ...hint, value }
}
