// Deathloom fork (backlog W17): this session's earlier price checks for Copy for
// Claude, per game. In memory only: gone when Orbhoarder closes, never saved.
import { shallowRef, type ShallowRef } from 'vue'
import type { ClaudeCheck } from './claude-link'

const RECENT: Record<'poe1' | 'poe2', ShallowRef<ClaudeCheck[]>> = { poe1: shallowRef([]), poe2: shallowRef([]) }

export function recentChecks (game: 'poe1' | 'poe2'): ShallowRef<ClaudeCheck[]> {
  return RECENT[game]
}
