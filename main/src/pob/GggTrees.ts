// Deathloom fork (Gerhard 4 Dec 2026): keeps GGG's official tree data exports
// up to date on this PC so tree views follow each patch without a new release.
// data.json only (github.com/grindinggear/*-export, listed in GGG's developer
// docs as data exports; no GGG API is called), at most once a day per export,
// with the ETag so an unchanged file isn't downloaded again. The converted
// layout is cached in apt-data/ggg-trees; without it (offline, first start) the
// tree views use PoB's layout (passive trees) or the bundled copy (Atlas tree).

import path from 'path'
import { promises as fs } from 'fs'
import { app, net } from 'electron'
import type { ServerEvents } from '../server'
import type { Logger } from '../RemoteLogger'
import type { PobTreeMapLayout } from '../../../ipc/types'
import { GGG_TREE_URLS, atlasLayout, passiveLayout, type GggTreeKind } from './ggg-tree'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const MAX_BYTES = 40 * 1024 * 1024
const TIMEOUT = 60_000

interface Cached { etag?: string, fetchedAt: number, checkedAt: number, layout: unknown }

export class GggTrees {
  private cache = new Map<GggTreeKind, Cached | null>()
  private running = new Map<GggTreeKind, Promise<void>>()
  // failed downloads with nothing cached: try again after an hour, not on every call
  private failedAt = new Map<GggTreeKind, number>()
  private dir = path.join(app.getPath('userData'), 'apt-data', 'ggg-trees')

  constructor (private server: ServerEvents, private logger: Logger) {
    this.server.onEventAnyClient('CLIENT->MAIN::ggg-tree', ({ requestId, kind }) => {
      if (kind !== 'atlas') return
      const send = this.server.replyTo()
      void this.get('atlas', true).then((c) => {
        send({ name: 'MAIN->CLIENT::ggg-tree', payload: { requestId, ok: c != null, layout: c?.layout, fetchedAt: c?.fetchedAt } })
      })
    })
  }

  // The passive tree layout for a game, if this PC has one (never waits for a
  // download: PoB's layout is used meanwhile)
  async passive (game: 'poe1' | 'poe2'): Promise<{ layout: PobTreeMapLayout, fetchedAt: number } | undefined> {
    const c = await this.get(game, false)
    return c ? { layout: c.layout as PobTreeMapLayout, fetchedAt: c.fetchedAt } : undefined
  }

  private async get (kind: GggTreeKind, waitIfNone: boolean): Promise<Cached | undefined> {
    if (!this.cache.has(kind)) this.cache.set(kind, await this.readDisk(kind))
    const c = this.cache.get(kind)
    const due = c ? Date.now() - c.checkedAt > DAY : Date.now() - (this.failedAt.get(kind) ?? 0) > HOUR
    if (due) {
      const job = this.refresh(kind)
      if (!c && waitIfNone) await job
    }
    return this.cache.get(kind) ?? undefined
  }

  private file (kind: GggTreeKind) { return path.join(this.dir, `${kind}.json`) }

  private async readDisk (kind: GggTreeKind): Promise<Cached | null> {
    try {
      const c = JSON.parse(await fs.readFile(this.file(kind), 'utf8')) as Cached
      return c && typeof c.fetchedAt === 'number' && typeof c.checkedAt === 'number' && c.layout ? c : null
    } catch {
      return null
    }
  }

  private refresh (kind: GggTreeKind): Promise<void> {
    const running = this.running.get(kind)
    if (running) return running
    const job = this.download(kind).finally(() => { this.running.delete(kind) })
    this.running.set(kind, job)
    return job
  }

  private async download (kind: GggTreeKind): Promise<void> {
    const old = this.cache.get(kind) ?? null
    const ctl = new AbortController()
    const timer = setTimeout(() => { ctl.abort() }, TIMEOUT)
    try {
      const headers: Record<string, string> = {}
      if (old?.etag) headers['If-None-Match'] = old.etag
      const res = await net.fetch(GGG_TREE_URLS[kind], { headers, signal: ctl.signal, cache: 'no-store' })
      let next: Cached
      if (res.status === 304 && old) {
        next = { ...old, checkedAt: Date.now() }
      } else if (res.ok) {
        const size = Number(res.headers.get('content-length') ?? 0)
        if (size > MAX_BYTES) throw new Error(`too big (${size} bytes)`)
        const text = await res.text()
        if (text.length > MAX_BYTES) throw new Error('too big')
        const data = JSON.parse(text)
        const now = Date.now()
        const layout = kind === 'atlas'
          ? atlasLayout(data, `GGG export ${new Date(now).toISOString().slice(0, 10)}`)
          : passiveLayout(data, kind)
        if (layout.nodes.length < 100) throw new Error('too few nodes')
        next = { etag: res.headers.get('etag') ?? undefined, fetchedAt: now, checkedAt: now, layout }
        this.logger.write(`info [GGG trees] ${kind}: ${layout.nodes.length} nodes`)
      } else {
        throw new Error(`HTTP ${res.status}`)
      }
      this.cache.set(kind, next)
      await fs.mkdir(this.dir, { recursive: true })
      await fs.writeFile(this.file(kind), JSON.stringify(next))
    } catch (e) {
      this.logger.write(`warn [GGG trees] ${kind}: ${(e as Error).message}`)
      // try again tomorrow, keep what we have
      if (old) this.cache.set(kind, { ...old, checkedAt: Date.now() })
      else this.failedAt.set(kind, Date.now())
    } finally {
      clearTimeout(timer)
    }
  }
}
