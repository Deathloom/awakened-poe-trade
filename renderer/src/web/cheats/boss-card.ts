// Deathloom fork (1 Jan 2027, 3 Dec list #22): boss fight card. When you enter a pinnacle
// boss's arena (the "You have entered …" line, or PoE2's scene line), the zone card shows
// that boss: Orbhoarder's short notes from Boss readiness, then your own checklist (one line
// each, written under Build progress → Boss readiness). Pure; tested in tests/boss-card.test.mjs.
//
// Arena names are from memory and a guess until checked in game: a wrong one only means the
// card doesn't open by itself there (Preview card still shows it).
import { BOSSES, BOSSES_POE2, type Boss } from '../pob/boss-readiness'
import type { Sheet } from './sheets'

type Game = 'poe1' | 'poe2'

// boss id -> arena zone name (English client)
const ARENAS_POE1: Array<{ boss: string, name: RegExp }> = [
  { boss: 'shaper', name: /^The Shaper's Realm$/i },
  { boss: 'uelder', name: /^Absence of Value and Meaning$/i },
  { boss: 'maven', name: /^Absence of Mercy and Empathy$/i },
  { boss: 'exarch', name: /^Absence of Patience and Wisdom$/i },
  { boss: 'eater', name: /^Absence of Symmetry and Harmony$/i },
  { boss: 'sirus', name: /^Eye of the Storm$/i },
  { boss: 'venarius', name: /^Cortex$/i }
]
const ARENAS_POE2: Array<{ boss: string, name: RegExp }> = [
  { boss: 'p2-arbiter', name: /^(?:The )?Burning Monolith$/i }
]

export const BOSS_SHEET_PREFIX = 'boss:'

// the boss card's sheet id for a zone name, or null
export function bossSheetForZone (name: string | null | undefined, game: Game): string | null {
  if (!name) return null
  const n = name.trim()
  const hit = (game === 'poe2' ? ARENAS_POE2 : ARENAS_POE1).find(a => a.name.test(n))
  return hit ? BOSS_SHEET_PREFIX + hit.boss : null
}

export function bossesFor (game: Game): Boss[] {
  // the pinnacle bosses (not the map tier rows), normal versions: the arena is the same for uber
  return (game === 'poe2' ? BOSSES_POE2 : BOSSES).filter(b => !b.uber && !/^(?:p2-)?t1[56]$/.test(b.id))
}

// your own checklist per boss: one line each (this PC, all windows)
export const BOSS_NOTES_KEY = 'deathloom.boss-notes.v1'
export type BossNotes = Record<string, string[]>

export function parseBossNotes (raw: string | null | undefined): BossNotes {
  try {
    const v = JSON.parse(raw ?? '{}')
    const out: BossNotes = {}
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [k, lines] of Object.entries(v)) {
        if (typeof k === 'string' && k.length <= 40 && Array.isArray(lines)) {
          out[k] = lines.filter((l): l is string => typeof l === 'string').map(l => l.slice(0, 200)).slice(0, 20)
        }
      }
    }
    return out
  } catch { return {} }
}

// text box -> lines (blank lines and spaces at the ends dropped)
export function notesFromText (text: string): string[] {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 20).map(l => l.slice(0, 200))
}

export function bossSheet (id: string, game: Game, notes: BossNotes): Sheet | null {
  if (!id.startsWith(BOSS_SHEET_PREFIX)) return null
  const bossId = id.slice(BOSS_SHEET_PREFIX.length)
  const boss = (game === 'poe2' ? BOSSES_POE2 : BOSSES).find(b => b.id === bossId)
  if (!boss) return null
  const mine = notes[bossId] ?? []
  return {
    id,
    label: boss.name,
    intro: '',
    sections: [
      { title: `What hits hardest: ${boss.hits.join(', ').toLowerCase()}`, lines: boss.mechanics },
      { title: 'Your checklist', lines: mine.length ? mine : ['Nothing yet: add your own lines under Build progress → Boss readiness.'] }
    ],
    check: 'Orbhoarder\'s notes are short and general.'
  }
}
