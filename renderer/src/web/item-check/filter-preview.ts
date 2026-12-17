// Deathloom fork (backlog idea 18, 17 Dec 2026): before a loot filter change, show
// which of your recent items it would hide or show. The game keeps no log of drops,
// so "recent items" are the ones you looked at with the loot filter key (kept on this
// PC, per game, the newest 30). Nothing is sent anywhere.
import { matchItem, type FilterBlock, type ItemFacts } from '../../../../ipc/loot-filter-edit'
import { gameKey } from '../game-storage'

export const RECENT_KEY = 'deathloom.filter-recent.v1'
export const MAX_RECENT = 30

export interface RecentItem { label: string, facts: ItemFacts, at: number }
export type Vis = 'Show' | 'Hide'
export interface PreviewChange { label: string, from: Vis, to: Vis }

const sameItem = (a: RecentItem, b: RecentItem) =>
  a.label === b.label && a.facts.base === b.facts.base && a.facts.rarity === b.facts.rarity

export function rememberItem (list: readonly RecentItem[], item: RecentItem, max = MAX_RECENT): RecentItem[] {
  return [...list.filter(x => !sameItem(x, item)), item].slice(-max)
}

// what the filter does with it: the first block that surely catches it (an item no
// block catches is shown); Minimal counts as shown
export function visOf (blocks: FilterBlock[], f: ItemFacts): Vis {
  const m = matchItem(blocks, f)
  return m.hit !== null && blocks[m.hit].vis === 'Hide' ? 'Hide' : 'Show'
}

// recent items whose Show / Hide would change; `skip` leaves out the item on screen
export function previewChange (before: FilterBlock[], after: FilterBlock[], recent: readonly RecentItem[], skip?: RecentItem): PreviewChange[] {
  const out: PreviewChange[] = []
  for (const r of recent) {
    if (skip && sameItem(r, skip)) continue
    const from = visOf(before, r.facts)
    const to = visOf(after, r.facts)
    if (from !== to) out.push({ label: r.label, from, to })
  }
  return out
}

export function parseRecent (raw: string | null): RecentItem[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(v)) return []
    return v.filter((x): x is RecentItem =>
      Boolean(x) && typeof x.label === 'string' && x.label.length <= 80 &&
      typeof x.at === 'number' && Boolean(x.facts) && typeof x.facts.base === 'string'
    ).slice(-MAX_RECENT)
  } catch { return [] }
}

export function loadRecent (): RecentItem[] {
  try { return parseRecent(localStorage.getItem(gameKey(RECENT_KEY))) } catch { return [] }
}

export function saveRecent (list: readonly RecentItem[]): void {
  try { localStorage.setItem(gameKey(RECENT_KEY), JSON.stringify(list)) } catch {}
}

export function previewText (changes: readonly PreviewChange[], max = 4): string {
  if (!changes.length) return ''
  const hide = changes.filter(c => c.to === 'Hide').map(c => c.label)
  const show = changes.filter(c => c.to === 'Show').map(c => c.label)
  const list = (xs: string[]) => xs.slice(0, max).join(', ') + (xs.length > max ? ` and ${xs.length - max} more` : '')
  const parts: string[] = []
  if (hide.length) parts.push(`also hides ${list(hide)}`)
  if (show.length) parts.push(`also shows ${list(show)}`)
  return `Of your recent items, this ${parts.join(' and ')}.`
}
