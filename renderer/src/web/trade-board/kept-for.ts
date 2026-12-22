// Deathloom fork (100 ideas #68): items you are keeping for a friend, with a note.
// This PC only (per game), entered by hand; nothing is shared. Pure parts here
// (tested in tests/kept-for.test.mjs); FriendsGroup.vue keeps the list.

export const KEPT_KEY = 'orbhoarder-local.kept-for.v1'
export const MAX_KEPT = 50

export interface KeptItem { id: string, item: string, friend: string, note: string, at: number }

// eslint-disable-next-line no-control-regex
const str = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''

export function parseKept (raw: string | null): KeptItem[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    if (!Array.isArray(v)) return []
    const out: KeptItem[] = []
    for (const x of v.slice(0, MAX_KEPT)) {
      const o = (x ?? {}) as Record<string, unknown>
      const item = str(o.item, 80)
      const friend = str(o.friend, 40)
      const id = str(o.id, 40)
      if (!item || !friend || !id) continue
      out.push({ id, item, friend, note: str(o.note, 120), at: typeof o.at === 'number' && o.at > 0 ? o.at : 0 })
    }
    return out
  } catch { return [] }
}

// newest first; refused when the item or the friend is empty, or the list is full
export function addKept (list: readonly KeptItem[], item: string, friend: string, note: string, at: number): KeptItem[] {
  const i = str(item, 80)
  const f = str(friend, 40)
  if (!i || !f || list.length >= MAX_KEPT) return [...list]
  return [{ id: `${at.toString(36)}-${list.length}`, item: i, friend: f, note: str(note, 120), at }, ...list]
}

export function removeKept (list: readonly KeptItem[], id: string): KeptItem[] {
  return list.filter(k => k.id !== id)
}

// grouped by friend (most items first), for the list
export function keptByFriend (list: readonly KeptItem[]): Array<{ friend: string, items: KeptItem[] }> {
  const by = new Map<string, { friend: string, items: KeptItem[] }>()
  for (const k of list) {
    const key = k.friend.toLowerCase()
    const g = by.get(key) ?? { friend: k.friend, items: [] }
    g.items.push(k)
    by.set(key, g)
  }
  return [...by.values()].sort((a, b) => b.items.length - a.items.length || a.friend.localeCompare(b.friend))
}

// a whisper to tell the friend (one click copies or sends it, never by itself)
export function keptWhisper (friendCharacter: string, items: readonly KeptItem[]): string {
  const names = items.map(k => k.item).join(', ')
  return `@${friendCharacter} I kept ${names} for you, want me to invite you?`
}
