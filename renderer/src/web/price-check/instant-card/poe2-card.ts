// Deathloom fork (W1): instant poe.ninja card data for a PoE2 item. Loaded on
// demand (like Poe2Check.vue) so the PoE2 parser stays out of the main chunk.
import { ItemCategory, ItemRarity, parseClipboard, type ParsedItem } from '@/poe2/parser'
import { usePoeninja } from '@/poe2/web/background/Prices'
import { getDetailsId } from '@/poe2/web/price-check/trends/getDetailsId'
import { poe2DataReady } from '../poe2-data'
import type { InstantCardData } from './instant-card'

const GEMS = new Set<ItemCategory>([
  ItemCategory.Gem, ItemCategory.SkillGem, ItemCategory.SupportGem, ItemCategory.MetaGem, ItemCategory.UncutGem
])

export function isInstantCandidate (item: ParsedItem): boolean {
  if (item.rarity === ItemRarity.Unique) return false
  if (item.category != null && GEMS.has(item.category)) return false
  return item.stackSize != null
}

// null = show the full window (data or prices not loaded yet, not an
// exchange item, or poe.ninja has no price for it)
export function poe2CardData (clipboard: string): InstantCardData | null {
  if (!poe2DataReady()) return null
  const parsed = parseClipboard(clipboard)
  if (!parsed.isOk()) return null
  const item = parsed.value
  if (!isInstantCandidate(item)) return null
  const ninja = usePoeninja()
  ninja.queuePricesFetch()
  const id = getDetailsId(item)
  const found = id && ninja.findPriceByQuery(id)
  const rate = ninja.xchgRate.value
  const unit = ninja.xchgRateCurrency.value?.id
  if (!found || !(found.primaryValue > 0) || !rate || (unit !== 'exalted' && unit !== 'chaos')) return null
  return {
    key: `poe2|${item.info.namespace}|${item.info.refName}`,
    name: item.info.name,
    icon: item.info.icon,
    unit,
    // poe.ninja PoE2 prices are in divines
    each: found.primaryValue * rate,
    divRate: rate,
    stack: item.stackSize?.value ?? null,
    stackMax: item.stackSize?.max ?? null,
    graph: found.sparkline?.data ?? [],
    url: found.url
  }
}
