// Deathloom fork (new-player mode, 22 Dec 2026): Learn → Game basics. The lessons are in
// the Learn data file (learn-data.ts); this keeps which ones you've read (per game), the
// wiki link and the "may be out of date" check. Pure (tests/learn-data.test.mjs).
import type { Game } from '@ipc/game'
import type { Lesson } from './learn-data'

export const LESSONS_READ_KEY = 'orbhoarder-local.lessons-read.v1'

export function parseRead (raw: string | null): Set<string> {
  try {
    const v: unknown = JSON.parse(raw ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 100) : [])
  } catch { return new Set() }
}

export function markRead (read: ReadonlySet<string>, id: string, on = true): string[] {
  const s = new Set(read)
  if (on) s.add(id); else s.delete(id)
  return [...s]
}

// the wiki's own search: opens the page when the name matches, else the search results
export function wikiUrl (game: Game, page: string): string {
  const host = game === 'poe2' ? 'www.poe2wiki.net' : 'www.poewiki.net'
  return `https://${host}/index.php?search=${encodeURIComponent(page)}`
}

const majorMinor = (s: string): [number, number] | null => {
  const m = /(\d+)\.(\d+)/.exec(s)
  return m ? [Number(m[1]), Number(m[2])] : null
}

// The newest patch notes thread is for a newer major version than the one the lessons were
// checked for ("3.31.0 Patch Notes" vs "3.30"): show "may be out of date", hide nothing.
export function mayBeStale (checked: string, newestPatchTitle: string | undefined): boolean {
  const a = majorMinor(checked)
  const b = newestPatchTitle ? majorMinor(newestPatchTitle) : null
  if (!a || !b) return false
  return b[0] > a[0] || (b[0] === a[0] && b[1] > a[1])
}

// 100 ideas #58: lessons whose title, summary or text has every typed word; the line
// that matched first is returned to show under the title
export function searchLessons (lessons: readonly Lesson[], query: string): Array<{ lesson: Lesson, line: string }> {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return lessons.map(lesson => ({ lesson, line: '' }))
  const out: Array<{ lesson: Lesson, line: string }> = []
  for (const l of lessons) {
    const texts = [l.title, l.sum, ...l.parts.flatMap(p => [p.h ?? '', p.p])]
    const all = texts.join(' ').toLowerCase()
    if (!words.every(w => all.includes(w))) continue
    const hit = l.parts.find(p => words.some(w => p.p.toLowerCase().includes(w)))
    let line = ''
    if (hit) {
      const lower = hit.p.toLowerCase()
      const i = Math.min(...words.map(w => lower.indexOf(w)).filter(i => i >= 0))
      const start = Math.max(0, i - 30)
      line = (start > 0 ? '…' : '') + hit.p.slice(start, start + 90) + (start + 90 < hit.p.length ? '…' : '')
    }
    out.push({ lesson: l, line })
  }
  return out
}
