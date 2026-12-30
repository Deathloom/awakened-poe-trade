// Deathloom fork (new-player mode, 22 Dec 2026): Learn's content per game (glossary, and
// the Game basics lessons) is data, not code: public/data/learn/learn-poe1.json and
// learn-poe2.json. The app ships a copy and main refreshes it once a day from this repo
// (main/src/LearnData.ts), like the Conquerors data. Pure: checks, search and the words
// to underline (unit-tested in tests/learn-data.test.mjs).
import type { Game } from '@ipc/game'
import type { GlossaryEntry } from '../glossary/glossary'

export interface LearnTerm extends GlossaryEntry {
  topic?: string
  // an everyday word ("Life", "Map"): in the Glossary, never underlined
  plain?: boolean
}

export interface LessonPart { h?: string, p: string }
export interface Lesson {
  id: string
  title: string
  // one line under the title
  sum: string
  parts: LessonPart[]
  // where Orbhoarder helps: 'view/sub' or 'settings/<page>', with a label
  helps?: Array<{ label: string, go: string }>
  // the wiki page to read more (path after the wiki's /w/)
  wiki?: string
}

export interface LearnData {
  v: 1
  game: Game
  // raised by hand when the content changes, so a newer copy wins over an older one
  rev: number
  // the game version the text was checked for ("3.30", "1.0.0c")
  checked: string
  glossary: LearnTerm[]
  lessons: Lesson[]
  // new-player guides (29 Dec 2026): checked one by one in guides.ts (cleanGuides), so an
  // older app ignores them and a broken one never stops the file loading
  guides?: unknown
}

export const learnDataPath = (game: Game) => `data/learn/learn-${game}.json`

const str = (v: unknown, max = 400) => typeof v === 'string' && v.length > 0 && v.length <= max

export function isLearnData (x: unknown, game: Game): x is LearnData {
  const d = x as Record<string, unknown> | null
  if (!d || typeof d !== 'object' || d.v !== 1 || d.game !== game) return false
  if (typeof d.rev !== 'number' || !str(d.checked, 20) || !Array.isArray(d.glossary) || !Array.isArray(d.lessons)) return false
  const termOk = (t: Record<string, unknown> | null) => t != null && str(t.term, 60) && str(t.meaning, 240) &&
    (t.also == null || (Array.isArray(t.also) && t.also.every(a => str(a, 60))))
  const lessonOk = (l: Record<string, unknown> | null) => l != null && str(l.id, 40) && str(l.title, 80) && str(l.sum, 200) &&
    Array.isArray(l.parts) && l.parts.length > 0 && (l.parts as Array<Record<string, unknown> | null>).every(p => p != null && str(p.p, 1200))
  return (d.glossary as Array<Record<string, unknown> | null>).every(termOk) &&
    (d.lessons as Array<Record<string, unknown> | null>).every(lessonOk)
}

// the words the guide lines and cheat sheets underline (everyday words left out)
export function underlineTerms (list: readonly LearnTerm[]): GlossaryEntry[] {
  return list.filter(t => !t.plain).map(t => ({ term: t.term, also: t.also, meaning: t.meaning }))
}

const norm = (s: string) => s.toLowerCase().replace(/['’]/g, '').trim()

// Glossary search: name matches first (start of the word, then anywhere), then meanings
export function searchGlossary (list: readonly LearnTerm[], q: string): LearnTerm[] {
  const n = norm(q)
  if (!n) return [...list]
  const rank = (t: LearnTerm) => {
    const names = [t.term, ...(t.also ?? [])].map(norm)
    if (names.some(x => x === n)) return 0
    if (names.some(x => x.startsWith(n) || x.includes(' ' + n))) return 1
    if (names.some(x => x.includes(n))) return 2
    if (norm(t.meaning).includes(n)) return 3
    return 9
  }
  return list.map(t => ({ t, r: rank(t) })).filter(x => x.r < 9)
    .sort((a, b) => a.r - b.r || a.t.term.localeCompare(b.t.term)).map(x => x.t)
}

// a newer refreshed copy wins; an older one (an app update brought newer text) doesn't
export function newerLearn (remote: { rev: number } | null | undefined, bundled: { rev: number } | null | undefined): boolean {
  return remote != null && (bundled == null || remote.rev >= bundled.rev)
}

// 100 ideas #54 / #59: a word picked in Jump to anything (the Glossary opens at it), and
// the words you opened, newest first (per game)
export const GLOSSARY_OPEN_KEY = 'orbhoarder-local.glossary-open.v1'
export const GLOSSARY_LOOKED_KEY = 'orbhoarder-local.glossary-looked.v1'
export function pushLooked (list: readonly string[], term: string, max = 30): string[] {
  return [term, ...list.filter(t => t !== term)].slice(0, max)
}
export function parseLooked (raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 30) : []
  } catch { return [] }
}
