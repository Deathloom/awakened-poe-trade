// Deathloom fork (W8): loot filter editor, the renderer side. What a filter can see of
// the copied item, the area level from Client.txt, and his filter's text (read by main,
// kept here until the file changes).
import { shallowRef } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { ItemRarity, type ParsedItem } from '@/parser'
import { parseLogLine } from '@/web/companion/game-log'
import { factsFromText, parseFilter, type FilterBlock, type FilterRarity, type ItemFacts } from '@ipc/loot-filter-edit'

// last map / zone level ("Generating level 83 area …"); hideouts and towns don't count
export const lastAreaLevel = shallowRef<number | null>(null)
Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  for (const line of e.lines) {
    const ev = parseLogLine(line, AppConfig().language)
    if (ev?.type === 'area' && !/hideout|town/i.test(ev.code)) lastAreaLevel.value = ev.level
  }
})

// the filter's base type for the item (uniques: their base; transfigured gems: the gem
// they come from, as in the loot filter add-on)
export function filterBase (item: ParsedItem): string {
  const info = item.info
  if (info.unique) return item.uniqueBase?.refName ?? info.unique.base
  if (info.gem?.transfigured && info.gem.normalVariant) return info.gem.normalVariant
  return info.refName
}

// gems, currency, cards …: Normal for the filter
export function filterRarity (item: ParsedItem): FilterRarity {
  return item.rarity ?? 'Normal'
}

// may an edit name a rarity for this item (gear and maps; not gems, currency, cards)
export function rarityMatters (item: ParsedItem): boolean {
  return item.rarity !== undefined && item.info.namespace === 'ITEM' && item.stackSize === undefined
}

export function itemFacts (item: ParsedItem, areaLevel: number | null): ItemFacts {
  const base = filterBase(item)
  const shape = item.uniqueBase ?? item.info
  return {
    ...factsFromText(item.rawText, base, AppConfig().language === 'en'),
    base,
    rarity: filterRarity(item),
    ilvl: item.itemLevel,
    quality: item.quality ?? 0,
    stack: item.stackSize?.value,
    gemLevel: item.gemLevel,
    mapTier: item.mapTier,
    width: shape.w,
    height: shape.h,
    corrupted: Boolean(item.isCorrupted),
    identified: !item.isUnidentified,
    mirrored: Boolean(item.isMirrored),
    fractured: Boolean(item.isFractured),
    synthesised: Boolean(item.isSynthesised),
    influences: [...item.influences],
    replica: item.rarity === ItemRarity.Unique ? item.info.refName.startsWith('Replica ') : false,
    transfigured: item.info.namespace === 'GEM' ? Boolean(item.info.gem?.transfigured) : undefined,
    memoryStrands: item.memoryStrands ?? 0,
    noMods: item.info.namespace !== 'ITEM' || item.stackSize !== undefined,
    areaLevel: areaLevel ?? undefined
  }
}

// ---- his filter, read by main ----
interface Cached { source: string, mtimeMs: number, blocks: FilterBlock[] }
let cache: Cached | null = null
export const filterState = shallowRef<{ loading: boolean, error: string, source: string, blocks: FilterBlock[] }>({ loading: false, error: '', source: '', blocks: [] })

let reqId = 0
Host.onEvent('MAIN->CLIENT::loot-filter', (e) => {
  if (e.requestId !== reqId) return
  const source = filterState.value.source
  if (!e.ok) { filterState.value = { loading: false, error: e.error ?? 'Could not read your filter.', source, blocks: [] }; return }
  if (e.same && cache?.source === source) { filterState.value = { loading: false, error: '', source, blocks: cache.blocks }; return }
  const blocks = parseFilter(e.text ?? '')
  cache = { source, mtimeMs: e.mtimeMs ?? 0, blocks }
  filterState.value = { loading: false, error: blocks.length ? '' : 'Your filter has no Show / Hide rules.', source, blocks }
})

// (re)read: main answers "same" without the text when the file didn't change
export function loadFilter (source: string) {
  reqId = 610000 + Math.floor(Math.random() * 80000)
  filterState.value = { ...filterState.value, loading: true, error: '', source }
  Host.sendEvent({
    name: 'CLIENT->MAIN::loot-filter',
    payload: { requestId: reqId, op: 'read', source, knownMtime: cache?.source === source ? cache.mtimeMs : undefined }
  })
}
