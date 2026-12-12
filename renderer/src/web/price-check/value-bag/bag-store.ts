// Deathloom fork (backlog #30): the value bag of this overlay window, one per game.
// In memory only: closing Orbhoarder empties it.
import { shallowRef, computed, type ShallowRef } from 'vue'
import { AppConfig } from '@/web/Config'
import { usePoeninja } from '@/web/background/Prices'
import { ItemCategory, ItemRarity, type ParsedItem } from '@/parser'
import { JEWELLERY, ARMOUR, WEAPON } from '@/parser/meta'
import { getDetailsId } from '../trends/getDetailsId'
import { itemNameFromText } from '@ipc/check-route'
import { addToBag, removeFromBag, setBagCount, setBagPrice, textKey, type BagEntry, type BagRow } from './value-bag'

type Game = 'poe1' | 'poe2'
const bags: Record<Game, ShallowRef<BagRow[]>> = {
  poe1: shallowRef<BagRow[]>([]),
  poe2: shallowRef<BagRow[]>([])
}
const divRates: Record<Game, ShallowRef<number | undefined>> = {
  poe1: shallowRef<number | undefined>(undefined),
  poe2: shallowRef<number | undefined>(undefined)
}

function game (): Game { return AppConfig().game === 'poe2' ? 'poe2' : 'poe1' }

export const bagRows = computed(() => bags[game()].value)
export const bagDivRate = computed(() => divRates[game()].value)

export function addBagEntry (entry: BagEntry, divRate: number | undefined) {
  const g = game()
  bags[g].value = addToBag(bags[g].value, entry)
  if (divRate) divRates[g].value = divRate
}
export function removeBagRow (key: string) { const g = game(); bags[g].value = removeFromBag(bags[g].value, key) }
export function setBagRowCount (key: string, n: number) { const g = game(); bags[g].value = setBagCount(bags[g].value, key, n) }
export function setBagRowPrice (key: string, each: number | null) { const g = game(); bags[g].value = setBagPrice(bags[g].value, key, each) }
export function setBagRows (rows: BagRow[]) { bags[game()].value = rows }

// a rare / magic piece of gear: poe.ninja's base type price isn't what this item is worth
function isGearRoll (item: ParsedItem): boolean {
  if (item.rarity !== ItemRarity.Rare && item.rarity !== ItemRarity.Magic) return false
  const c = item.category
  return c != null && (JEWELLERY.has(c) || ARMOUR.has(c) || WEAPON.has(c) || c === ItemCategory.Jewel || c === ItemCategory.AbyssJewel || c === ItemCategory.Quiver)
}

export function poe1BagEntry (item: ParsedItem, clipboard: string): { entry: BagEntry, divRate: number | undefined } {
  const ninja = usePoeninja()
  ninja.queuePricesFetch()
  const gear = isGearRoll(item)
  const id = gear ? null : getDetailsId(item)
  const found = id ? ninja.findPriceByQuery(id) : null
  const each = found && found.chaos > 0 ? found.chaos : null
  const variant = id?.variant ? ` (${id.variant})` : ''
  return {
    entry: {
      key: id && each != null ? `poe1|${id.ns}|${id.name}|${id.variant ?? ''}` : `poe1|text|${textKey(clipboard)}`,
      name: `${item.info.name}${variant}`,
      icon: item.info.icon || null,
      count: item.stackSize?.value ?? 1,
      each,
      unit: 'chaos'
    },
    divRate: ninja.xchgRate.value
  }
}

// an item the parser couldn't read (or PoE2 data not loaded yet): name only, no price
export function textBagEntry (clipboard: string, unit: BagEntry['unit']): BagEntry | null {
  const n = itemNameFromText(clipboard)
  if (!n) return null
  const stack = /^Stack Size: ([\d,.\s]+)\//m.exec(clipboard)
  const count = stack ? Number(stack[1].replace(/[,.\s]/g, '')) : 1
  return { key: `${game()}|text|${textKey(clipboard)}`, name: n.name, icon: null, count: count > 0 ? count : 1, each: null, unit }
}
