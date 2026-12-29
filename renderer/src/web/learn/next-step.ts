// Deathloom fork (100 ideas #52, #63): What to do next, and the lesson of the day.
// Pure (tests/learn-data.test.mjs).
import type { Lesson } from './learn-data'
import { nextUnreadGuide, type Guide } from './guides'

export interface StepState { id: string, label: string, how: string, go?: string, done: boolean }
export interface NextStep { text: string, go?: string, label: string }

// the first Start here step not done; when all are, the next unread guide (new-player
// guides, 29 Dec 2026), then the next unread lesson, then Tours
export function whatNext (steps: readonly StepState[], lessons: readonly Lesson[], read: ReadonlySet<string>,
  guides: readonly Guide[] = [], guidesRead: ReadonlySet<string> = new Set()): NextStep {
  const s = steps.find(x => !x.done)
  if (s) return { label: s.label, text: s.how, go: s.go }
  const g = nextUnreadGuide(guides, guidesRead)
  if (g) return { label: `Read "${g.title}"`, text: g.sum, go: 'learn/tips' }
  const l = lessons.find(x => !read.has(x.id))
  if (l) return { label: `Read "${l.title}"`, text: l.sum, go: 'learn/basics' }
  return { label: 'You have done the basics', text: 'Start here, the guides and every lesson are done. Tours and the Glossary are there when you need them.', go: 'learn/tours' }
}

// one unread lesson a day, the same all day (day: days since 1970 in local time)
export function lessonOfDay (lessons: readonly Lesson[], read: ReadonlySet<string>, day: number): Lesson | undefined {
  const unread = lessons.filter(l => !read.has(l.id))
  if (!unread.length) return undefined
  return unread[((day % unread.length) + unread.length) % unread.length]
}

export function localDay (ms: number): number {
  const d = new Date(ms)
  return Math.floor((ms - d.getTimezoneOffset() * 60000) / 86400000)
}
