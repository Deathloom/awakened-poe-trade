// Deathloom fork: the uniques and gems your build still needs, as the Shopping tab last
// saw them, kept on this PC for the "You need this" flag in price check. Was part of the
// friends' trade board (removed 22 Dec 2026); the storage key stays, so the list is kept.
import { gameKey } from '../game-storage'

export const SHOPPING_NAMES_KEY = 'deathloom.board-wants.v1'

export function normName (s: string | undefined): string {
  return (s ?? '').toLowerCase().replace(/^superior\s+/, '').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export function parseWants (raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? 'null')
    if (!v || !Array.isArray(v.names)) return []
    return v.names.filter((n: unknown): n is string => typeof n === 'string' && n.trim().length > 0).map((n: string) => n.slice(0, 120)).slice(0, 200)
  } catch { return [] }
}

let last = ''
export function setShoppingNames (names: string[]) {
  const next = parseWants(JSON.stringify({ names: [...new Set(names)] }))
  const sig = next.join('\n')
  if (sig === last) return
  last = sig
  try { localStorage.setItem(gameKey(SHOPPING_NAMES_KEY), JSON.stringify({ names: next, at: new Date().toISOString() })) } catch {}
}
