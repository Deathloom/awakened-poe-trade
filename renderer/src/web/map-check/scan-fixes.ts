// Deathloom fork (scan fixes, 4 Dec 2026): the mods the user picked for misread map /
// waystone scan lines, kept in local storage per game (PoE2 uses "<key>.poe2").
// Stays on this PC; nothing is sent anywhere.
import { gameKey } from '@/web/game-storage'
import type { ScanFixes } from './map-scan'

const KEY = 'map-scan-fixes'
// oldest fixes drop off past this
const MAX = 300

export function loadScanFixes (): ScanFixes {
  try {
    const raw = JSON.parse(localStorage.getItem(gameKey(KEY)) ?? 'null')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    const out: ScanFixes = {}
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'string' && k.length <= 300 && v.length <= 300) out[k] = v
    }
    return out
  } catch { return {} }
}

function save (fixes: ScanFixes) {
  try { localStorage.setItem(gameKey(KEY), JSON.stringify(fixes)) } catch {}
}

export function addScanFix (key: string, template: string): ScanFixes {
  // newest last, so the oldest drop off first
  const entries = Object.entries(loadScanFixes()).filter(([k]) => k !== key)
  entries.push([key, template])
  const fixes = Object.fromEntries(entries.slice(-MAX))
  save(fixes)
  return fixes
}

export function removeScanFix (key: string): ScanFixes {
  const fixes = Object.fromEntries(Object.entries(loadScanFixes()).filter(([k]) => k !== key))
  save(fixes)
  return fixes
}

export function clearScanFixes (): ScanFixes {
  save({})
  return {}
}
