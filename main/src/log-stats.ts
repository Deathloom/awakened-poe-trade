// Deathloom fork (100 ideas #90, #91): the error log writes a warning or error that
// repeats straight away once, with a count when something else comes (or a minute
// passes), and counts errors and warnings per feature ("[neversink]", "[Learn]") this
// session for Settings → Troubleshooting. Pure (tests/log-stats.test.mjs).

export const SQUASH_MS = 60 * 1000

export class LogSquash {
  private last = ''
  private lastAt = 0
  private repeats = 0

  // the lines to write for this message (none while it repeats; the count comes first
  // when a different line or the minute ends the run)
  step (message: string, now = Date.now()): string[] {
    const squashable = /^(warn|error) /.test(message)
    if (squashable && message === this.last && now - this.lastAt < SQUASH_MS) {
      this.repeats++
      return []
    }
    const out: string[] = []
    if (this.repeats > 0) out.push(`info [log] the line before repeated ${this.repeats} more time${this.repeats === 1 ? '' : 's'}`)
    this.repeats = 0
    this.last = squashable ? message : ''
    this.lastAt = now
    out.push(message)
    return out
  }
}

export interface FeatureCount { feature: string, errors: number, warnings: number }

export class FeatureCounts {
  private map = new Map<string, FeatureCount>()
  add (message: string) {
    const m = /^(error|warn) \[([^\]]{1,40})\]/.exec(message)
    if (!m) return
    const c = this.map.get(m[2]) ?? { feature: m[2], errors: 0, warnings: 0 }
    if (m[1] === 'error') c.errors++; else c.warnings++
    this.map.set(m[2], c)
  }

  list (): FeatureCount[] {
    return [...this.map.values()].sort((a, b) => (b.errors - a.errors) || (b.warnings - a.warnings) || a.feature.localeCompare(b.feature))
  }
}

// 100 ideas #87: Client.txt grows forever; over 1 GB the app reads it more slowly
export const CLIENT_LOG_BIG = 1024 * 1024 * 1024
export function clientLogSizeNote (bytes: number | undefined): { warn: boolean, detail: string } | null {
  if (bytes == null || !Number.isFinite(bytes)) return null
  const gb = bytes / CLIENT_LOG_BIG
  const size = gb >= 0.1 ? `${gb.toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`
  if (bytes < CLIENT_LOG_BIG) return { warn: false, detail: `found (${size})` }
  return {
    warn: true,
    detail: `found, but it is ${size}: big game logs make the game and Orbhoarder slower to read them. With the game closed, rename Client.txt (for example to Client-old.txt) or delete it; the game starts a new one. Orbhoarder keeps what it already read.`
  }
}
