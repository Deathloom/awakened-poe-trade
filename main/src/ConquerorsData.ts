// Deathloom fork (13 Dec 2026): keeps the PoE2 Conquerors helper's data current without a
// new release. Once a day it reads renderer/public/data/poe2/conquerors.json from this
// repo (master for stable builds, dev for test builds; the file there is built from the
// game's tables by the Conquerors data workflow and merged by hand). A copy that passes
// the checks in conquerors-refresh.ts is kept in userData/conquerors and served at
// /cq-data/conquerors.json; the helper falls back to the copy bundled with the app.
import { app, net } from 'electron'
import type { Server } from 'http'
import { existsSync, readFileSync, promises as fsp } from 'fs'
import path from 'path'
import { cqDataUrl, keepRemote, looksLikeCq } from './conquerors-refresh'
import { lootGoblinUserAgent } from './proxy'
import type { Logger } from './RemoteLogger'
import { noteData, registerData } from './data-status'

const NAME = 'Conquerors data (PoE2)'

const BUNDLED = 'data/poe2/conquerors.json'
const DAY_MS = 24 * 60 * 60 * 1000
const FIRST_CHECK_MS = 4 * 60 * 1000
const MAX_BYTES = 4 * 1024 * 1024
const TIMEOUT_MS = 60 * 1000

function patchOf (file: string): string | undefined {
  try {
    if (!existsSync(file)) return undefined
    const p = (JSON.parse(readFileSync(file, 'utf8')) as { patch?: unknown }).patch
    return typeof p === 'string' ? p : undefined
  } catch { return undefined }
}

export class ConquerorsData {
  private dir = path.join(app.getPath('userData'), 'conquerors')
  private file = path.join(this.dir, 'conquerors.json')
  private busy = false

  constructor (server: Server, private logger: Logger) {
    server.addListener('request', (req, res) => {
      if (!req.url?.startsWith('/cq-data/')) return
      if (req.method !== 'GET' || !/^\/cq-data\/conquerors\.json(\?|$)/.test(req.url)) { res.statusCode = 404; res.end(); return }
      fsp.readFile(this.file)
        .then(body => {
          res.setHeader('content-type', 'application/json')
          res.setHeader('cache-control', 'no-store')
          res.end(body)
        })
        .catch(() => { res.statusCode = 404; res.end() })
    })
    registerData(NAME, 'this repo on GitHub (renderer/public/data/poe2/conquerors.json)', async () => { await this.check() })
    setTimeout(() => { void this.check() }, FIRST_CHECK_MS)
    setInterval(() => { void this.check() }, DAY_MS)
  }

  private async check () {
    if (this.busy) return
    this.busy = true
    try {
      const bundled = patchOf(path.join(__dirname, BUNDLED))
      // an app update can bring a newer copy than the one saved earlier
      const cached = patchOf(this.file)
      if (cached && !keepRemote(cached, bundled)) await fsp.rm(this.file, { force: true })

      const text = await this.getText(cqDataUrl(app.getVersion()))
      const d: unknown = JSON.parse(text)
      if (!looksLikeCq(d)) throw new Error('downloaded data failed the checks, kept the old copy')
      noteData(NAME, { ok: true, version: `patch ${d.patch}` })
      if (!keepRemote(d.patch, bundled)) return
      const old = existsSync(this.file) ? await fsp.readFile(this.file, 'utf8') : null
      if (old === text) return
      await fsp.mkdir(this.dir, { recursive: true })
      await fsp.writeFile(this.file + '.tmp', text)
      await fsp.rename(this.file + '.tmp', this.file)
      this.logger.write(`info [Conquerors] data updated (patch ${d.patch})`)
    } catch (e) {
      noteData(NAME, { ok: false, error: (e as Error).message })
      this.logger.write(`warn [Conquerors] ${(e as Error).message}`)
    } finally { this.busy = false }
  }

  private async getText (url: string): Promise<string> {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
    try {
      const res = await net.fetch(url, { signal: ctl.signal, cache: 'no-store', headers: { 'user-agent': lootGoblinUserAgent() } })
      if (!res.ok) throw new Error(`data file: HTTP ${res.status}`)
      if (Number(res.headers.get('content-length')) > MAX_BYTES) throw new Error('data file too large')
      const text = await res.text()
      if (text.length > MAX_BYTES) throw new Error('data file too large')
      return text
    } finally { clearTimeout(timer) }
  }
}
