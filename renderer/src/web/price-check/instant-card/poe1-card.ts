// Deathloom fork (W1): instant poe.ninja card data for a PoE1 item.
import { ItemCategory, ItemRarity, type ParsedItem } from '@/parser'
import { usePoeninja } from '@/web/background/Prices'
import { getDetailsId } from '../trends/getDetailsId'
import type { InstantCardData } from './instant-card'

// Exchange-style items: stackables (currency, cards, fragments, scarabs, essences,
// oils…) and captured beasts. Gear, gems and uniques keep the full window.
export function isInstantCandidate (item: ParsedItem): boolean {
  if (item.category === ItemCategory.CapturedBeast) return true
  if (item.rarity === ItemRarity.Unique) return false
  if (item.category === ItemCategory.Gem) return false
  return item.stackSize != null || item.category === ItemCategory.CapturedBeast
}

export function poe1CardData (item: ParsedItem): InstantCardData | null {
  if (!isInstantCandidate(item)) return null
  const { findPriceByQuery, xchgRate } = usePoeninja()
  const id = getDetailsId(item)
  const found = id && findPriceByQuery(id)
  if (!found || !(found.chaos > 0)) return null
  return {
    key: `poe1|${item.info.namespace}|${item.info.refName}`,
    name: item.info.name,
    icon: item.info.icon,
    unit: 'chaos',
    each: found.chaos,
    divRate: xchgRate.value,
    stack: item.stackSize?.value ?? null,
    stackMax: item.stackSize?.max ?? null,
    graph: found.graph ?? [],
    url: found.url
  }
}
