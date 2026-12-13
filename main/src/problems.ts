// Deathloom fork (problem dot, 4 Dec 2026): what is wrong right now, for the small
// status dot on the window's top bar and the overlay bar. Fed by the error log
// (error lines), the poe.ninja proxy (old copy / failed download), map and essence
// scans that couldn't read lines, and Path of Building checks. Same for PoE1 and
// PoE2: a problem that is about one game carries `game` and only shows there.
// No Electron imports (the tests run it in Node).

import type { Problem, ProblemKey } from '../../ipc/types'

export type NinjaResult = { ok: true } | { ok: false, staleAt?: number, error: string }

// a scan that missed lines only stays on the dot this long
export const SCAN_SHOWN_MS = 10 * 60 * 1000
// a price list that wasn't asked for again this long (league changed, panel closed) is dropped
const NINJA_FORGET_MS = 45 * 60 * 1000

interface NinjaTarget { game: 'poe1' | 'poe2', at: number, failed: false | { staleAt?: number, error: string } }

export function ninjaGame (target: string): 'poe1' | 'poe2' | null {
  if (!target.startsWith('poe.ninja/')) return null
  return target.startsWith('poe.ninja/poe2/') ? 'poe2' : 'poe1'
}

function clock (at: number): string {
  const d = new Date(at)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function firstLine (s: string, max = 140): string {
  const line = s.split('\n', 1)[0].trim()
  return line.length > max ? line.slice(0, max - 1) + '…' : line
}

export class Problems {
  private fixed = new Map<string, Problem>()
  private ninja = new Map<string, NinjaTarget>()
  private errors = { count: 0, since: 0, last: '' }
  private last = '[]'

  constructor (
    // told whenever the list changed
    private onChange: (list: Problem[]) => void,
    private now: () => number = Date.now,
    // takes the home folder and tokens out of log lines before they are shown
    private scrub: (text: string) => string = (t) => t
  ) {}

  // game: a problem about one game only (one slot per game)
  set (key: ProblemKey, p: { level: Problem['level'], text: string, fix?: string, keys?: string[] } | null, game?: 'poe1' | 'poe2') {
    const slot = `${key}/${game ?? '*'}`
    const was = this.fixed.get(slot)
    if (!p) this.fixed.delete(slot)
    // same text again: keep when it started
    else if (!was || was.text !== p.text || was.key === 'scan') this.fixed.set(slot, { key, ...(game ? { game } : {}), at: this.now(), ...p })
    this.changed()
  }

  // every line written to the log (see RemoteLogger)
  onLogLine (message: string) {
    if (!message.startsWith('error ')) return
    if (!this.errors.count) this.errors.since = this.now()
    this.errors.count++
    this.errors.last = firstLine(this.scrub(message.slice('error '.length)))
    this.changed()
  }

  // the person looked at the errors ("Mark as seen")
  errorsSeen () {
    this.errors = { count: 0, since: 0, last: '' }
    this.changed()
  }

  // a poe.ninja price list request finished (fresh, old copy or nothing)
  onNinja (target: string, res: NinjaResult) {
    const game = ninjaGame(target)
    if (!game) return
    this.ninja.set(target, { game, at: this.now(), failed: res.ok ? false : { staleAt: res.staleAt, error: res.error } })
    this.changed()
  }

  onScanMisread (target: 'map-scan' | 'essence-scan', game: 'poe1' | 'poe2', missed: number, read: number) {
    const what = target === 'essence-scan' ? 'Essence scan' : game === 'poe2' ? 'Waystone scan' : 'Map scan'
    const text = read && missed < read
      ? `${what}: ${missed} of ${read} lines not read`
      : `${what} found nothing it could read`
    this.set('scan', { level: 'warn', text, fix: 'Scan again with the item fully on screen; the lines are in the error log.' }, game)
  }

  list (): Problem[] {
    const now = this.now()
    const out: Problem[] = []
    for (const p of this.fixed.values()) {
      if (p.key === 'scan' && now - p.at > SCAN_SHOWN_MS) continue
      out.push(p)
    }
    for (const game of ['poe1', 'poe2'] as const) {
      let failed: { staleAt?: number, error: string, at: number } | null = null
      for (const [target, t] of this.ninja) {
        if (now - t.at > NINJA_FORGET_MS) { this.ninja.delete(target); continue }
        if (t.game !== game || !t.failed) continue
        // several lists (PoE2): the oldest copy counts
        if (!failed || (t.failed.staleAt ?? 0) < (failed.staleAt ?? 0)) failed = { ...t.failed, at: t.at }
      }
      if (!failed) continue
      out.push(failed.staleAt
        ? {
            key: 'prices',
            game,
            level: 'warn',
            at: failed.at,
            text: `poe.ninja can't be reached: prices are an old copy from ${clock(failed.staleAt)}`,
            fix: 'Tried again every few minutes by itself.'
          }
        : {
            key: 'prices',
            game,
            level: 'error',
            at: failed.at,
            text: `poe.ninja prices couldn't be downloaded (${firstLine(this.scrub(failed.error), 80)})`,
            fix: 'Check your internet connection; tried again by itself.'
          })
    }
    if (this.errors.count) {
      out.push({
        key: 'errors',
        level: 'error',
        at: this.errors.since,
        text: `${this.errors.count} error${this.errors.count === 1 ? '' : 's'} in the error log since ${clock(this.errors.since)}. Last: ${this.errors.last}`,
        fix: 'Settings → Backup and troubleshooting → Error log. Mark as seen clears this.'
      })
    }
    return out.sort((a, b) => b.at - a.at)
  }

  // re-checks expiry (scans, old price lists) and tells the windows if anything changed
  changed () {
    const list = this.list()
    const key = JSON.stringify(list)
    if (key === this.last) return
    this.last = key
    this.onChange(list)
  }
}
