// Deathloom fork (100 ideas #86, #91): Troubleshooting → Data files and Errors this
// session. How to show a data file's state. Pure (tests/data-files.test.mjs).
import type { DataStatusRow } from '@ipc/types'

export function ago (ms: number | undefined, now: number): string {
  if (!ms) return 'not yet this run'
  const m = Math.max(0, Math.round((now - ms) / 60000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}

export type DataTone = 'ok' | 'warn' | 'idle'
export function rowState (r: DataStatusRow, now: number): { tone: DataTone, text: string } {
  if (r.error && (!r.okAt || (r.checkedAt ?? 0) > r.okAt)) {
    return { tone: 'warn', text: `last try failed ${ago(r.checkedAt, now)}: ${r.error}. The app keeps using the copy it has.` }
  }
  if (r.okAt) return { tone: 'ok', text: `up to date, checked ${ago(r.okAt, now)}` }
  return { tone: 'idle', text: r.canRefresh ? 'using the copy that came with the app; not checked yet this run' : 'read when you open it' }
}
