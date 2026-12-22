// Deathloom fork (backlog idea 40, 17 Dec 2026): how much of the PC's saved panel
// data (localStorage) Orbhoarder uses. Every log is capped (farming runs and the
// ledger at 2000 entries), so the browser's 5 MB limit is far away; this shows how
// far, and says plainly when it gets close, instead of saves failing silently.

// Chromium's localStorage limit per origin, counted in UTF-16 code units (2 bytes each)
export const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024
export const STORAGE_WARN_SHARE = 0.8

export interface StorageItem { key: string, bytes: number }
export interface StorageUse { total: number, share: number, top: StorageItem[], warn: boolean }

export function storageUse (entries: Iterable<[string, string]>, topN = 5): StorageUse {
  const items: StorageItem[] = []
  let total = 0
  for (const [key, value] of entries) {
    const bytes = (key.length + value.length) * 2
    total += bytes
    items.push({ key, bytes })
  }
  items.sort((a, b) => b.bytes - a.bytes)
  const share = total / STORAGE_LIMIT_BYTES
  return { total, share, top: items.slice(0, topN), warn: share >= STORAGE_WARN_SHARE }
}

// "deathloom.farming.runs.v1.poe2" → "farming runs (PoE2)"
export function storageLabel (key: string): string {
  let k = key.replace(/^deathloom\./, '')
  let game = ''
  const g = k.match(/\.(poe1|poe2)$/)
  if (g) { game = g[1] === 'poe2' ? ' (PoE2)' : ' (PoE1)'; k = k.slice(0, -g[0].length) }
  k = k.replace(/\.v\d+$/, '').replace(/[._-]+/g, ' ').trim()
  return (k || key) + game
}

export function fmtBytes (n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  if (n >= 1024) return `${Math.round(n / 1024)} kB`
  return `${n} B`
}

// 100 ideas #98: what Clear may remove from this page. Sign-ins, pairing and the
// tab-usage counts stay (they have their own places); everything else can be cleared,
// with Undo for 10 seconds.
export function clearableKey (key: string): boolean {
  return !/token|auth|secret|pair|sign-?in|tab-use/i.test(key)
}
