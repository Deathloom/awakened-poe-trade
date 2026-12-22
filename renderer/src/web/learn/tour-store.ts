// Deathloom fork (new-player mode, 22 Dec 2026): which guided tour is open (DesktopApp
// shows it over the window), and which are done per game.
import { ref } from 'vue'
import { gameKey } from '../game-storage'
import { TOURS_DONE_KEY, parseDone } from './tours'

export const guidedTour = ref<string | null>(null)

export function toursDone (): Set<string> {
  try { return parseDone(localStorage.getItem(gameKey(TOURS_DONE_KEY))) } catch { return new Set() }
}
export function markTourDone (id: string) {
  const s = toursDone(); s.add(id)
  try { localStorage.setItem(gameKey(TOURS_DONE_KEY), JSON.stringify([...s])) } catch {}
}
