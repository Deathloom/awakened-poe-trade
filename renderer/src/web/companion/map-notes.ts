// Deathloom fork (22 Dec ideas, #12): a short note per map ("great layout, skip the
// boss"), shown in This session the next time you run that map. Per game, by the map's
// name as the game log says it, this PC only, newest 200. Pure apart from localStorage
// (tested in tests/map-notes.test.mjs).
import { gameKey } from '../game-storage'

export const MAP_NOTES_KEY = 'deathloom.map-notes.v1'
export const MAX_NOTES = 200
export const MAX_NOTE = 120
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype'])

export interface MapNote { text: string, at: number }
export type MapNotes = Record<string, MapNote>

export function cleanNote (s: unknown): string {
  // eslint-disable-next-line no-control-regex
  return typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE) : ''
}

export function parseNotes (raw: string | null): MapNotes {
  const out: MapNotes = {}
  try {
    const v = JSON.parse(raw ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out
    for (const [name, n] of Object.entries(v as Record<string, Partial<MapNote> | null>)) {
      if (!n || UNSAFE.has(name) || name.length > 80) continue
      const text = cleanNote(n.text)
      if (text) out[name] = { text, at: typeof n.at === 'number' && Number.isFinite(n.at) ? n.at : 0 }
    }
  } catch {}
  return out
}

// Set (or with empty text, remove) the note for a map; keeps the newest MAX_NOTES.
export function setNote (notes: MapNotes, name: string, text: string, now: number): MapNotes {
  if (!name || UNSAFE.has(name) || name.length > 80) return notes
  const t = cleanNote(text)
  const next: MapNotes = Object.fromEntries(Object.entries(notes).filter(([k]) => k !== name))
  if (t) next[name] = { text: t, at: now }
  const keys = Object.keys(next)
  if (keys.length <= MAX_NOTES) return next
  return Object.fromEntries(keys.sort((a, b) => next[b].at - next[a].at).slice(0, MAX_NOTES).map(k => [k, next[k]]))
}

export function loadNotes (): MapNotes {
  try { return parseNotes(localStorage.getItem(gameKey(MAP_NOTES_KEY))) } catch { return {} }
}
export function saveNotes (n: MapNotes) {
  try { localStorage.setItem(gameKey(MAP_NOTES_KEY), JSON.stringify(n)) } catch {}
}
