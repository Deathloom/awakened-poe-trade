// Deathloom fork (100 ideas #94): after an update, the health check runs once by itself
// (a minute and a half after start, when the game log and Path of Building are found)
// and a Windows notification names any problem. The version last started is kept in
// userData/last-version.txt. Pure parts here (tested in tests/after-update.test.mjs).
import type { HealthItem } from '../../ipc/types'

export const AFTER_UPDATE_DELAY_MS = 90_000

// only when an earlier version ran on this PC (a first install isn't an update)
export function updatedSince (lastSeen: string | null | undefined, now: string): boolean {
  const last = (lastSeen ?? '').trim()
  return last !== '' && /^\d+\.\d+\.\d+/.test(last) && last !== now
}

export function afterUpdateText (version: string, items: readonly HealthItem[]): string | null {
  const bad = items.filter(h => !h.ok && !h.warn)
  if (!bad.length) return null
  const names = bad.slice(0, 3).map(h => h.name).join(', ')
  return `Orbhoarder ${version}: the check after the update found ${bad.length} problem${bad.length === 1 ? '' : 's'} (${names}${bad.length > 3 ? ', …' : ''}). Settings → Troubleshooting shows what to do.`
}
