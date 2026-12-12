// Deathloom fork (problem dot, 4 Dec 2026): the list of what is wrong right now,
// kept by the app's main process (main/src/problems.ts) and shared by every window.
// Problems about one game (prices, scans, PoB) only show while that game is played.
import { computed, shallowRef } from 'vue'
import type { Problem } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'

const all = shallowRef<Problem[]>([])
let started = false

export function useProblems () {
  if (!started) {
    started = true
    Host.onEvent('MAIN->CLIENT::problems', ({ list }) => { all.value = list })
    Host.sendEvent({ name: 'CLIENT->MAIN::problems', payload: { op: 'status' } })
  }
  return computed(() => {
    const game = AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
    return all.value.filter(p => !p.game || p.game === game)
  })
}

// the errors were looked at: they stop lighting the dot (the log keeps them)
export function markErrorsSeen () {
  Host.sendEvent({ name: 'CLIENT->MAIN::problems', payload: { op: 'seen' } })
}
