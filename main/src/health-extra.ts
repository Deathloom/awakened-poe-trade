// Deathloom fork (backlog #8, 11 Dec 2026): more lines for the health check
// (Settings → Tools, "Run checks" on the problem dot): hotkeys another program
// holds, screen reading (map / waystone / essence scan) and PoB for PoE2.
// No Electron imports (the tests run it in Node).

import type { HealthItem } from '../../ipc/types'

export interface HotkeyState {
  // keys another program had when Orbhoarder last tried to register them (game in front)
  taken: string[]
  // keys the game itself needs, so they are never registered
  reserved: string[]
  // false until the game has been in front once since Orbhoarder started
  tried: boolean
}

function keyList (keys: string[]): string {
  const uniq = [...new Set(keys)]
  return uniq.length > 4 ? `${uniq.slice(0, 4).join(', ')} and ${uniq.length - 4} more` : uniq.join(', ')
}

export function hotkeyHealth (h: HotkeyState | null): HealthItem {
  const name = 'Hotkeys over the game'
  if (!h) return { name, ok: false, warn: true, detail: 'Not started yet: the overlay is still loading. Check again in a minute.' }
  if (h.taken.length) {
    return { name, ok: false, detail: `Another program holds ${keyList(h.taken)}, so ${h.taken.length === 1 ? 'it does' : 'they do'} nothing in game. Close that program (Discord, OBS, a GPU overlay) or pick other keys in Settings → Hotkeys.` }
  }
  if (h.reserved.length) {
    return { name, ok: false, warn: true, detail: `The game needs ${keyList(h.reserved)} itself, so Orbhoarder skips ${h.reserved.length === 1 ? 'that key' : 'those keys'}. Pick other keys in Settings → Hotkeys.` }
  }
  if (!h.tried) return { name, ok: true, detail: 'set; checked for clashes the first time the game is in front' }
  return { name, ok: true, detail: 'all registered' }
}

export function ocrHealth (ready: boolean | null): HealthItem {
  const name = 'Screen reading (map, waystone and essence scan)'
  if (ready === null) return { name, ok: false, warn: true, detail: 'Not started yet: the overlay is still loading. Check again in a minute.' }
  return ready
    ? { name, ok: true, detail: 'ready' }
    : { name, ok: false, detail: 'The text reader didn\'t load, so scans find nothing. Restart Orbhoarder; if it stays, reinstall it (Save diagnostics and send it with a bug report).' }
}

export function pob2Health (s: { state: string, error?: string, version?: string } | null): HealthItem {
  const name = 'Path of Building (PoE2)'
  switch (s?.state) {
    case 'ready': return { name, ok: true, detail: s.version ? `installed (${s.version})` : 'installed' }
    case 'installing':
    case 'updating': return { name, ok: true, detail: 'downloading now' }
    case 'error': return { name, ok: false, detail: `Couldn't be set up: ${s.error ?? 'unknown error'}. Open PoB-PoE2 again (Build tab) to retry.` }
    default: return { name, ok: true, detail: 'not downloaded yet; it downloads the first time you open it' }
  }
}
