// Deathloom fork (NeverSink tiers): keeps NeverSink's loot filter tiers up to date on
// their own. On the first price check of the day main downloads NeverSink's filter for
// that game from GitHub (at most once a day per game, with If-None-Match so an
// unchanged filter costs one small reply), keeps the tier lists in
// userData/neversink/<game>.json and hands them to the windows. Offline or on a
// failed download the last copy on disk is used; without one, the windows use the copy
// bundled with the app (renderer/public/data/…/neversink-tiers.json).
// MIT, (c) NeverSink; see ipc/neversink-tiers.ts.

import { app, net } from 'electron'
import { existsSync, mkdirSync, promises as fsp, readFileSync } from 'fs'
import { join } from 'path'
import type { ServerEvents } from './server'
import type { Logger } from './RemoteLogger'
import { noteData, registerData } from './data-status'
import { asGame } from '../../ipc/game'
import { NS_FILTER_URL, isNsTable, looksComplete, parseNeverSink, type NsGame, type NsTable } from '../../ipc/neversink-tiers'

export const NS_REFRESH_MS = 24 * 60 * 60 * 1000
const NS_RETRY_MS = 60 * 60 * 1000
const NS_MAX_BYTES = 8 * 1024 * 1024

interface Stored { table: NsTable, checkedAt: number, etag?: string }

const nsName = (g: NsGame) => `NeverSink item tiers (${g === 'poe2' ? 'PoE2' : 'PoE1'})`

export class NeverSinkTiers {
  private mem = new Map<NsGame, Stored>()
  private inflight = new Map<NsGame, Promise<Stored | null>>()
  // a failed download waits an hour before the next try
  private failedAt = new Map<NsGame, number>()

  constructor (
    private server: ServerEvents,
    private logger: Logger
  ) {
    // 100 ideas #86 / #99: listed under Data files; Refresh now downloads both again
    for (const g of ['poe1', 'poe2'] as const) {
      registerData(nsName(g), 'NeverSink\'s loot filter on GitHub', async () => { await this.refresh(g, this.mem.get(g) ?? this.readDisk(g)) })
    }
    this.server.onEventAnyClient('CLIENT->MAIN::neversink-tiers', (req) => {
      const send = this.server.replyTo()
      const game = asGame(req.game)
      void this.get(game).then((s) => {
        send({
          name: 'MAIN->CLIENT::neversink-tiers',
          payload: { requestId: Number(req.requestId) || 0, game, table: s?.table ?? null, checkedAt: s?.checkedAt }
        })
      })
    })
  }

  private dir () { return join(app.getPath('userData'), 'neversink') }

  private readDisk (game: NsGame): Stored | undefined {
    try {
      const file = join(this.dir(), game + '.json')
      if (!existsSync(file)) return undefined
      const s = JSON.parse(readFileSync(file, 'utf8')) as Stored
      if (!isNsTable(s?.table, game) || typeof s.checkedAt !== 'number') return undefined
      return s
    } catch { return undefined }
  }

  private async get (game: NsGame): Promise<Stored | null> {
    let s = this.mem.get(game) ?? this.readDisk(game)
    if (s) this.mem.set(game, s)
    const now = Date.now()
    const due = !s || now - s.checkedAt >= NS_REFRESH_MS || s.checkedAt > now
    const waiting = now - (this.failedAt.get(game) ?? 0) < NS_RETRY_MS
    if (due && !waiting) {
      let job = this.inflight.get(game)
      if (!job) {
        job = this.refresh(game, s).finally(() => this.inflight.delete(game))
        this.inflight.set(game, job)
      }
      s = (await job) ?? s
    }
    return s ?? null
  }

  private async refresh (game: NsGame, old: Stored | undefined): Promise<Stored | null> {
    try {
      const headers: Record<string, string> = { 'User-Agent': `Orbhoarder/${app.getVersion()} (+https://github.com/Deathloom/awakened-poe-trade)` }
      if (old?.etag) headers['If-None-Match'] = old.etag
      const res = await net.fetch(NS_FILTER_URL[game], { headers, signal: AbortSignal.timeout(30_000), cache: 'no-store' })
      let next: Stored
      if (res.status === 304 && old) {
        next = { ...old, checkedAt: Date.now() }
      } else {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        if (Number(res.headers.get('content-length') ?? 0) > NS_MAX_BYTES) throw new Error('filter too large')
        const buf = Buffer.from(await res.arrayBuffer())
        if (buf.length > NS_MAX_BYTES) throw new Error('filter too large')
        const table = parseNeverSink(buf.toString('utf8'), game)
        if (!looksComplete(table)) throw new Error('filter has too few tiers (format changed?)')
        next = { table, checkedAt: Date.now(), etag: res.headers.get('etag') ?? undefined }
        if (table.version !== old?.table.version) this.logger.write(`info [neversink] ${game} tiers updated to filter ${table.version || '?'}`)
      }
      this.mem.set(game, next)
      this.failedAt.delete(game)
      noteData(nsName(game), { ok: true, version: next.table.version || undefined })
      mkdirSync(this.dir(), { recursive: true })
      await fsp.writeFile(join(this.dir(), game + '.json'), JSON.stringify(next))
      return next
    } catch (e) {
      this.failedAt.set(game, Date.now())
      noteData(nsName(game), { ok: false, error: (e as Error).message })
      this.logger.write(`warn [neversink] ${game}: ${(e as Error).message}; using the last copy`)
      return null
    }
  }
}
