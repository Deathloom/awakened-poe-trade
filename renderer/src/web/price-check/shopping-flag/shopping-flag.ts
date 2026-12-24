// Deathloom fork (N11): "You need this" flag in price check. The checked item is on
// your Shopping list (uniques and gems your build still needs, as the Shopping tab
// last saw it) or on your own buy list. Reads this PC's storage only; nothing is
// sent anywhere. Pure apart from localStorage (tested in tests/shopping-flag.test.mjs).
import { gameKey } from '../../game-storage'
import { normName, parseWants, SHOPPING_NAMES_KEY } from '../../market-history/shopping-names'
import { BUY_KEY } from '../../market-history/market-tools'

export interface ShoppingFlag {
  // where it is listed, for the flag's text
  list: 'shopping' | 'buy'
  // the name as written on that list
  name: string
}

function read (k: string): string | null {
  try { return localStorage.getItem(k) } catch { return null }
}

export function buyListNames (raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    return Array.isArray(v)
      ? v.flatMap(e => e && typeof e.name === 'string' && e.name.trim() ? [e.name.slice(0, 120)] : []).slice(0, 200)
      : []
  } catch { return [] }
}

// `names`: the item's own names (unique / gem name first). Exact name match (case and
// punctuation ignored): "Arc" must not flag "Arc of Surging".
export function matchShopping (names: string[], shopping: string[], buy: string[]): ShoppingFlag | null {
  const wanted = names.map(normName).filter(n => n.length >= 3)
  if (!wanted.length) return null
  const hit = (list: string[]) => list.find(w => {
    const n = normName(w)
    return wanted.includes(n)
  })
  const s = hit(shopping)
  if (s) return { list: 'shopping', name: s }
  const b = hit(buy)
  if (b) return { list: 'buy', name: b }
  return null
}

export function shoppingFlagFor (names: Array<string | undefined>): ShoppingFlag | null {
  const list = names.filter((n): n is string => typeof n === 'string' && n.length > 0)
  if (!list.length) return null
  return matchShopping(list, parseWants(read(gameKey(SHOPPING_NAMES_KEY))), buyListNames(read(gameKey(BUY_KEY))))
}
