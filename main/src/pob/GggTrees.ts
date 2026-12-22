// Deathloom fork (Gerhard 4 Dec 2026): keeps GGG's official tree data exports
// up to date on this PC so tree views follow each patch without a new release.
// data.json only (github.com/grindinggear/*-export, listed in GGG's developer
// docs as data exports; no GGG API is called), at most once a day per export,
// with the ETag so an unchanged file isn't downloaded again. The converted
// layout is cached in apt-data/ggg-trees; without it (offline, first start) the
// tree views use PoB's layout (passive trees) or the bundled copy (Atlas tree).
// Atlas tree art (Gerhard 4 Dec 2026, tree views only): the two sprite sheets the
// atlas export names on GGG's own CDN (web.poecdn.com), downloaded when the atlas
// tree is first shown and kept in apt-data/ggg-trees/art. Never bundled.

import path from 'path'
import { promises as fs } from 'fs'
import { app, net } from 'electron'
import type { ServerEvents } from '../server'
import type { Logger } from '../RemoteLogger'
import { noteData, registerData } from '../data-status'
import type { PobTreeMapLayout } from '../../../ipc/types'
import { GGG_ART_URL, artBytesOk, GGG_TREE_URLS, atlasLayout, passiveLayout, type GggAtlasLayout, type GggTreeKind } from './ggg-tree'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const MAX_BYTES = 40 * 1024 * 1024
const TIMEOUT = 60_000
const MAX_ART_BYTES = 12 * 1024 * 1024
// bump when the converted layout changes shape: older caches are converted again
const FORMAT = 3 // 3: PoE2 arcs (11 Dec 2026)

interface Cached { format?: number, etag?: string, fetchedAt: number, checkedAt: number, layout: unknown }

export interface GggAtlasArtImages { background?: string, group?: string }

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }

const treeName = (k: GggTreeKind) => k === 'atlas' ? 'Atlas tree (GGG)' : `Passive tree (GGG, ${k === 'poe2' ? 'PoE2' : 'PoE1'})`

export class GggTrees {
  private cache = new Map<GggTreeKind, Cached | null>()
  private running = new Map<GggTreeKind, Promise<void>>()
  // failed downloads with nothing cached: try again after an hour, not on every call
  private failedAt = new Map<GggTreeKind, number>()
  private dir = path.join(app.getPath('userData'), 'apt-data', 'ggg-trees')

  constructor (private server: ServerEvents, private logger: Logger) {
    for (const k of ['poe1', 'poe2', 'atlas'] as const) registerData(treeName(k), 'GGG\'s tree export on GitHub (read when a tree is opened)')
    this.server.onEventAnyClient('CLIENT->MAIN::ggg-tree', ({ requestId, kind }) => {
      const send = this.server.replyTo()
      if (kind === 'atlas-art') {
        void this.atlasArt().then((art) => {
          send({ name: 'MAIN->CLIENT::ggg-tree', payload: { requestId, ok: art != null, art } })
        })
        return
      }
      if (kind !== 'atlas') return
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

  // the atlas export's background and group-art sheets as data: URLs (cached on
  // disk; a failed download is tried again after an hour)
  async atlasArt (): Promise<GggAtlasArtImages | undefined> {
    const art = ((await this.get('atlas', true))?.layout as GggAtlasLayout | undefined)?.art
    if (!art) return undefined
    const [background, group] = await Promise.all([this.image(art.background?.url), this.image(art.group?.url)])
    void this.pruneArt([art.background?.url, art.group?.url])
    return background || group ? { background, group } : undefined
  }

  private images = new Map<string, Promise<string | undefined>>()
  private imageFailedAt = new Map<string, number>()
  private image (url?: string): Promise<string | undefined> {
    if (!url || !GGG_ART_URL.test(url)) return Promise.resolve(undefined)
    if (Date.now() - (this.imageFailedAt.get(url) ?? 0) < HOUR) return Promise.resolve(undefined)
    let p = this.images.get(url)
    if (!p) {
      p = this.loadImage(url).then((v) => {
        if (!v) { this.images.delete(url); this.imageFailedAt.set(url, Date.now()) }
        return v
      })
      this.images.set(url, p)
    }
    return p
  }

  private artName (url: string): { name: string, ext: string } {
    const m = /\/([\w.-]+)\.(webp|png|jpg)(?:\?([\w-]+))?$/.exec(url)!
    return { name: `${m[1]}${m[3] ? `-${m[3]}` : ''}.${m[2]}`, ext: m[2] }
  }

  private async loadImage (url: string): Promise<string | undefined> {
    const { name, ext } = this.artName(url)
    const file = path.join(this.dir, 'art', name)
    let buf: Buffer | undefined
    try { buf = await fs.readFile(file) } catch {}
    if (!buf || !artBytesOk(buf, ext)) {
      const ctl = new AbortController()
      const timer = setTimeout(() => { ctl.abort() }, TIMEOUT)
      try {
        const res = await net.fetch(url, { signal: ctl.signal, redirect: 'error' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        if (Number(res.headers.get('content-length') ?? 0) > MAX_ART_BYTES) throw new Error('too big')
        buf = Buffer.from(await res.arrayBuffer())
        if (buf.length > MAX_ART_BYTES) throw new Error('too big')
        if (!artBytesOk(buf, ext)) throw new Error('not a picture')
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, buf)
        this.logger.write(`info [GGG trees] atlas art ${name}: ${buf.length} bytes`)
      } catch (e) {
        this.logger.write(`warn [GGG trees] atlas art ${name}: ${(e as Error).message}`)
        return undefined
      } finally {
        clearTimeout(timer)
      }
    }
    return `data:${MIME[ext]};base64,${buf.toString('base64')}`
  }

  // old league sheets go once the new ones are in use
  private async pruneArt (urls: Array<string | undefined>) {
    const keep = new Set(urls.filter((u): u is string => !!u && GGG_ART_URL.test(u)).map(u => this.artName(u).name))
    if (!keep.size) return
    try {
      const dir = path.join(this.dir, 'art')
      for (const f of await fs.readdir(dir)) {
        if (!keep.has(f) && /^[\w.-]+\.(webp|png|jpg)$/.test(f)) await fs.unlink(path.join(dir, f)).catch(() => {})
      }
    } catch {}
  }

  private file (kind: GggTreeKind) { return path.join(this.dir, `${kind}.json`) }

  private async readDisk (kind: GggTreeKind): Promise<Cached | null> {
    try {
      const c = JSON.parse(await fs.readFile(this.file(kind), 'utf8')) as Cached
      if (!(c && typeof c.fetchedAt === 'number' && typeof c.checkedAt === 'number' && c.layout)) return null
      // made by an older version: use it, but download and convert again now
      return c.format === FORMAT ? c : { ...c, etag: undefined, checkedAt: 0 }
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
        noteData(treeName(kind), { ok: true })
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
        next = { format: FORMAT, etag: res.headers.get('etag') ?? undefined, fetchedAt: now, checkedAt: now, layout }
        this.logger.write(`info [GGG trees] ${kind}: ${layout.nodes.length} nodes`)
        noteData(treeName(kind), { ok: true, version: `${layout.nodes.length} nodes` })
      } else {
        throw new Error(`HTTP ${res.status}`)
      }
      this.cache.set(kind, next)
      await fs.mkdir(this.dir, { recursive: true })
      await fs.writeFile(this.file(kind), JSON.stringify(next))
    } catch (e) {
      this.logger.write(`warn [GGG trees] ${kind}: ${(e as Error).message}`)
      noteData(treeName(kind), { ok: false, error: (e as Error).message })
      // try again tomorrow, keep what we have
      if (old) this.cache.set(kind, { ...old, checkedAt: Date.now() })
      else this.failedAt.set(kind, Date.now())
    } finally {
      clearTimeout(timer)
    }
  }
}
