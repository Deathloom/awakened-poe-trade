// Deathloom fork (error log, 3 Dec 2026): the app log also goes to a file, so errors
// and scan misreads can be looked at after Orbhoarder was closed. Size-capped and
// rotated: orbhoarder.log, then orbhoarder.1.log … orbhoarder.<keep>.log, so the
// folder never holds more than (keep + 1) × maxBytes. Tokens, cookies and the home
// folder are taken out before a line is written. Never throws: a log that can't be
// written must not break the app. No Electron imports (the tests run it in Node).

import * as fs from 'fs'
import * as path from 'path'
import { scrubText } from './report-scrub'

export const LOG_NAME = 'orbhoarder.log'

export interface LogFileOptions {
  // one file's size before it is rotated
  maxBytes?: number
  // older files kept besides the current one
  keep?: number
  // home folder to take out of the lines
  home?: string
}

export class LogFile {
  readonly file: string
  private maxBytes: number
  private keep: number
  private home: string
  private size = -1
  private broken = false

  constructor (readonly dir: string, opts: LogFileOptions = {}) {
    this.file = path.join(dir, LOG_NAME)
    this.maxBytes = opts.maxBytes ?? 1024 * 1024
    this.keep = Math.max(1, opts.keep ?? 2)
    this.home = opts.home ?? ''
  }

  // orbhoarder.log, orbhoarder.1.log, … (newest first)
  files (): string[] {
    const out = [this.file]
    for (let i = 1; i <= this.keep; ++i) out.push(this.rotated(i))
    return out
  }

  private rotated (i: number): string {
    return path.join(this.dir, LOG_NAME.replace(/\.log$/, `.${i}.log`))
  }

  append (text: string) {
    if (this.broken) return
    try {
      if (this.size < 0) {
        fs.mkdirSync(this.dir, { recursive: true })
        try { this.size = fs.statSync(this.file).size } catch { this.size = 0 }
      }
      let line = scrubText(text, this.home)
      if (!line.endsWith('\n')) line += '\n'
      // one huge entry (a whole OCR dump, a long stack) can't take the file over its cap
      if (line.length > this.maxBytes / 4) line = line.slice(0, Math.floor(this.maxBytes / 4)) + ' …(cut)\n'
      const bytes = Buffer.byteLength(line, 'utf8')
      if (this.size > 0 && this.size + bytes > this.maxBytes) this.rotate()
      fs.appendFileSync(this.file, line, 'utf8')
      this.size += bytes
    } catch {
      // disk full, folder not writable…: stop trying for this run
      this.broken = true
    }
  }

  private rotate () {
    const oldest = this.rotated(this.keep)
    try { fs.rmSync(oldest, { force: true }) } catch {}
    for (let i = this.keep - 1; i >= 1; --i) {
      try { fs.renameSync(this.rotated(i), this.rotated(i + 1)) } catch {}
    }
    try { fs.renameSync(this.file, this.rotated(1)) } catch {}
    this.size = 0
  }

  // all files, oldest first, for Save diagnostics
  readAll (): string {
    const parts: string[] = []
    for (const f of this.files().reverse()) {
      try { parts.push(fs.readFileSync(f, 'utf8')) } catch {}
    }
    return parts.join('')
  }
}
