// Deathloom fork (backlog #43): counts the Orbhoarder window's tab and sub-tab
// opens into this PC's localStorage (usage-stats.ts). Nothing is sent anywhere.
// Two windows counting at the same moment can lose one open (read, add, write):
// fine for a rough "what gets used" view.
import { ref, watch } from 'vue'
import type { Game } from '@ipc/game'
import { USAGE_KEY, USAGE_OFF_KEY, VOTES_KEY, emptyStats, parseStats, recordOpen, parseVotes, castVote, type UsageStats, type Vote, type PanelVotes } from './usage-stats'
import { subTabsFor } from '../desktop/tabs'

function readOff (): boolean {
  try { return localStorage.getItem(USAGE_OFF_KEY) === '1' } catch { return false }
}
// the tick in Settings; every window follows it (storage event)
export const usageOff = ref(readOff())
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === USAGE_OFF_KEY || e.key == null) usageOff.value = readOff() })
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
  // read the stored tick too: another window may have just switched it off
  if (usageOff.value || readOff()) return
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(recordOpen(loadUsage(), game, view, sub, Date.now()))) } catch {}
}

// what a window shows for a tab: PoE2 shows its first sub-tab when the saved one is PoE1-only
function shownSub (v: string, s: string | undefined, g: Game): string {
  if (!s) return ''
  const shown = subTabsFor(v, g)
  return shown.some(t => t.id === s) ? s : (shown[0]?.id ?? '')
}

// a tab counts each time you open it, a sub-tab each time you switch to it.
// Not counted: the tab a window opens on (start, reload) and a game switch.
export function trackTabUse (view: () => string, sub: (view: string) => string | undefined, game: () => Game) {
  let lastView = view()
  let lastGame = game()
  let lastSub = shownSub(lastView, sub(lastView), lastGame)
  // the sub-tab still to show up for a tab the window opened on by itself (not a click)
  let quiet = !lastSub
  return watch(() => [view(), sub(view()), game()] as const, ([v, s, g]) => {
    const real = shownSub(v, s, g)
    if (g !== lastGame) {
      lastGame = g; lastView = v; lastSub = real; quiet = !real
      return
    }
    if (v !== lastView) {
      lastView = v; lastSub = ''; quiet = false
      count(g, v, undefined)
    }
    if (!real || real === lastSub) return
    const first = !lastSub
    lastSub = real
    // the sub-tab a restored tab mounts with (window start, game switch) isn't an open
    if (quiet && first) { quiet = false; return }
    quiet = false
    count(g, v, real)
  })
}

// 22 Dec ideas #37: panel thumbs (shared by the windows through storage)
export const panelVotes = ref(loadVotes())
function loadVotes () {
  try { return parseVotes(localStorage.getItem(VOTES_KEY)) } catch { return {} }
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === VOTES_KEY || e.key == null) panelVotes.value = loadVotes() })
}
export function votePanel (id: string, v: Vote) {
  panelVotes.value = castVote(loadVotes(), id, v)
  try { localStorage.setItem(VOTES_KEY, JSON.stringify(panelVotes.value)) } catch {}
}
export function clearVotes () {
  panelVotes.value = {}
  try { localStorage.removeItem(VOTES_KEY) } catch {}
}

// 100 ideas I7: guide thumbs, per game; only this PC sees them (Settings → Your data → Tab use)
export const guideVotes = ref<PanelVotes>({})
export function loadGuideVotes (key: string) {
  try { guideVotes.value = parseVotes(localStorage.getItem(key)) } catch { guideVotes.value = {} }
  return guideVotes.value
}
export function voteGuide (key: string, id: string, v: Vote) {
  guideVotes.value = castVote(loadGuideVotes(key), id, v)
  try { localStorage.setItem(key, JSON.stringify(guideVotes.value)) } catch {}
}
export function clearGuideVotes (key: string) {
  guideVotes.value = {}
  try { localStorage.removeItem(key) } catch {}
}
