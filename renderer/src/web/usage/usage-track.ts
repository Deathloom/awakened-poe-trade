// Deathloom fork (backlog #43): counts the Orbhoarder window's tab and sub-tab
// opens into this PC's localStorage (usage-stats.ts). Nothing is sent anywhere.
import { ref, watch } from 'vue'
import type { Game } from '@ipc/game'
import { USAGE_KEY, USAGE_OFF_KEY, emptyStats, parseStats, recordOpen, type UsageStats } from './usage-stats'
import { subTabsFor } from '../desktop/tabs'

export const usageOff = ref(readOff())
function readOff (): boolean {
  try { return localStorage.getItem(USAGE_OFF_KEY) === '1' } catch { return false }
}
export function setUsageOff (off: boolean) {
  usageOff.value = off
  try {
    if (off) localStorage.setItem(USAGE_OFF_KEY, '1')
    else localStorage.removeItem(USAGE_OFF_KEY)
  } catch {}
}

export function loadUsage (): UsageStats {
  try { return parseStats(localStorage.getItem(USAGE_KEY), Date.now()) } catch { return emptyStats(Date.now()) }
}
export function resetUsage () {
  try { localStorage.removeItem(USAGE_KEY) } catch {}
}
function count (game: Game, view: string, sub: string | undefined) {
  if (usageOff.value) return
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(recordOpen(loadUsage(), game, view, sub, Date.now()))) } catch {}
}

// a tab counts once each time it is opened; a sub-tab each time it shows
// (opening a tab on its saved sub-tab counts both)
export function trackTabUse (view: () => string, sub: (view: string) => string | undefined, game: () => Game) {
  let lastView = ''
  let lastSub = ''
  return watch(() => [view(), sub(view()), game()] as const, ([v, s, g]) => {
    if (v !== lastView) { lastView = v; lastSub = ''; count(g, v, undefined) }
    if (!s) return
    // PoE2 shows its first sub-tab when the saved one is PoE1-only
    const shown = subTabsFor(v, g)
    const real = shown.some(t => t.id === s) ? s : shown[0]?.id
    if (!real || real === lastSub) return
    lastSub = real
    count(g, v, real)
  }, { immediate: true })
}
