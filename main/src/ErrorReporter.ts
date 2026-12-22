// Deathloom fork: automatic problem reports.
//
// Crashes and code errors (main process, overlay pages, Path of Building's Lua),
// scrubbed on this PC. Since 22 Dec 2026 they go to Orbhoarder's login service
// (POST /v2/report, kept 30 days in its database) with the build sync sign-in
// (autoSender); before that they were GitHub issues, which private sharing refuses.
// One row per problem (key = hash of where it happened); repeats only count.
// At most one send per problem and a few per app run. Nothing is sent when not
// signed in or when turned off (Settings → Path of Building, off by default).

import * as crypto from 'crypto'
import * as os from 'os'
import { app } from 'electron'
import type { ServerEvents } from './server'
import type { Logger } from './RemoteLogger'
import { scrubText } from './report-scrub'

export type ReportSource = 'main' | 'overlay' | 'pob'

export interface ReportSender {
  // false when it couldn't be sent (not signed in, offline, ...)
  report: (r: { key: string, title: string, body: string, seen: string }) => Promise<{ sent: boolean, reason?: string }>
}

const MAX_PER_RUN = 5
const LOG_LINES = 40

// Lines that look like our own code failing (not "build not found" style messages)
export function isCodeError (message: string): boolean {
  // Deathloom fork (19 Nov): ImpactServer's own error() messages ("Seed must be…",
  // "PoB doesn't recognise this item's base type", "Loadout not found…") are
  // answers for the player, not bugs. A real Lua bug names another file/line or
  // says "attempt to…" / "bad argument" / "stack overflow".
  const first = message.split('\n')[0]
  const own = /^ImpactServer\.lua:\d+: (.*)$/.exec(first)
  if (own && !/\.lua:\d+:|attempt to |bad argument|stack overflow|nil value/.test(own[1]) && !/stack traceback/.test(message)) return false
  return /\.lua:\d+:/.test(message) || /\b(TypeError|ReferenceError|RangeError|SyntaxError)\b/.test(message)
}

// Same problem -> same key: numbers, paths and quoted values left out
export function reportKey (source: ReportSource, message: string, stack?: string): string {
  const firstFrame = (stack ?? '').split('\n').map(l => l.trim()).find(l => l.startsWith('at ')) ?? ''
  const norm = (s: string) => s
    .replace(/[A-Za-z]:[\\/][^\s:'"]*/g, '<path>')
    .replace(/\/[^\s:'"]+\//g, '<path>/')
    .replace(/"[^"]*"|'[^']*'/g, '<v>')
    // keep Lua line numbers (they tell code sites apart), drop other numbers
    .replace(/(\.lua:\d+)|\d+/g, (m, lua: string | undefined) => lua ?? 'n')
  const text = `${source}|${norm(message.split('\n')[0])}|${norm(firstFrame.replace(/:\d+:\d+\)?$/, ''))}`
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 12)
}

// No home folder (Windows user name) and no secrets in reports: GitHub tokens,
// Authorization headers, POESESSID cookies and token-like query/JSON values
export function scrub (text: string): string {
  return scrubText(text, os.homedir())
}

// Deathloom fork: "Report a bug / Suggest a feature" (desktop window). Without a
// GitHub sign-in in Orbhoarder, the same text opens as a new issue in the browser.
export type UserReportKind = 'bug' | 'idea'

export function issueUrl (kind: UserReportKind, title: string, text: string): string {
  const body = [
    `Orbhoarder ${app.getVersion()} · ${os.type()} ${os.release()}`,
    '',
    text.trim() || (kind === 'bug' ? '**What happened?**\n\n\n**What did you expect?**\n' : '**What would you like Orbhoarder to do?**\n'),
    '',
    kind === 'bug' ? '_Logs: Settings → Troubleshooting → Save diagnostics, then attach the .zip here (or a screenshot)._' : ''
  ].join('\n')
  return 'https://github.com/Deathloom/awakened-poe-trade/issues/new?labels=' + (kind === 'bug' ? 'bug' : 'enhancement') +
    '&title=' + encodeURIComponent(title.trim() ? `[${kind}] ${title.trim()}` : '') +
    '&body=' + encodeURIComponent(body)
}

const MAX_USER_REPORTS_PER_RUN = 10

export class ErrorReporter {
  private userReports = 0

  private sentKeys = new Set<string>()
  private sentCount = 0
  enabled: () => boolean = () => true
  // 22 Dec 2026: where automatic reports go (the login service); unset = the sender
  autoSender: ReportSender | null = null

  constructor (
    private logger: Logger,
    private sender: ReportSender,
    server: ServerEvents
  ) {
    process.on('uncaughtException', (err) => {
      this.logger.write(`error [main] ${err.stack ?? err.message}`)
      this.capture('main', err.message, err.stack)
    })
    process.on('unhandledRejection', (reason) => {
      const err = reason instanceof Error ? reason : new Error(String(reason))
      this.logger.write(`error [main] unhandled rejection: ${err.stack ?? err.message}`)
      this.capture('main', err.message, err.stack)
    })
    server.onEventAnyClient('CLIENT->MAIN::report-error', (e) => {
      this.logger.write(`error [overlay] ${e.message}${e.stack ? '\n' + e.stack : ''}`)
      this.capture('overlay', e.message, e.stack, e.where)
    })
  }

  async userReport (r: { kind: UserReportKind, title: string, text: string, includeLog: boolean, where?: string }): Promise<{ sent: boolean, reason?: string }> {
    const title = scrub(r.title.replace(/\s+/g, ' ').trim()).slice(0, 110)
    const text = scrub(r.text.trim()).slice(0, 8000)
    if (!title) return { sent: false, reason: 'no title' }
    if (this.userReports >= MAX_USER_REPORTS_PER_RUN) return { sent: false, reason: 'too many reports this run' }
    this.userReports += 1
    const version = app.getVersion()
    const log = r.includeLog
      ? scrub(this.logger.history.trimEnd().split('\n').filter(l => !l.includes('debug [Shortcuts]')).slice(-LOG_LINES).join('\n'))
      : ''
    const body = [
      `**Orbhoarder** ${version} · ${os.type()} ${os.release()}${r.where ? ` · ${r.where}` : ''}`,
      '',
      text || '_(no details)_',
      ...(log ? ['', '<details><summary>Last log lines</summary>', '', '```', log, '```', '', '</details>'] : []),
      '',
      `_Sent from Orbhoarder's ${r.kind === 'bug' ? 'Report a bug' : 'Suggest a feature'} button._`
    ].join('\n')
    const key = 'user-' + crypto.randomBytes(6).toString('hex')
    const res = await this.sender.report({ key, title: `[${r.kind}] ${title}`, body, seen: '' })
    this.logger.write(res.sent ? `info [report] sent ${r.kind} ${key}` : `info [report] ${r.kind} not sent (${res.reason ?? 'unknown'})`)
    return res
  }

  capture (source: ReportSource, message: string, stack?: string, where?: string) {
    try {
      if (!this.enabled() || !message) return
      const key = reportKey(source, message, stack)
      if (this.sentKeys.has(key) || this.sentCount >= MAX_PER_RUN) return
      this.sentKeys.add(key)
      this.sentCount += 1
      const version = app.getVersion()
      const firstLine = scrub(message.split('\n')[0]).slice(0, 110)
      // privacy pass 13 Dec 2026: no log lines in automatic reports (they can hold player,
      // character and build names); only the error itself, scrubbed
      const body = [
        `**Orbhoarder** ${version} · ${os.type()} ${os.release()} · ${source}${where ? ` (${where})` : ''}`,
        '',
        '```',
        scrub(message),
        scrub(stack ?? '').trim(),
        '```',
        '',
        '_Sent automatically by Orbhoarder. Turn off in Settings → Path of Building._'
      ].join('\n')
      void (this.autoSender ?? this.sender).report({
        key,
        title: `[auto] ${source}: ${firstLine}`,
        body,
        seen: `Seen again: Orbhoarder ${version} · ${os.type()} ${os.release()}${where ? ` · ${where}` : ''}`
      }).then((res) => {
        this.logger.write(res.sent ? `info [report] sent problem report ${key}` : `info [report] not sent (${res.reason ?? 'unknown'})`)
      }).catch((err: Error) => {
        this.logger.write(`info [report] not sent (${err.message})`)
      })
    } catch {
      // never let reporting itself fail the app
    }
  }
}
