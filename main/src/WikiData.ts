// Deathloom fork: keeps the wiki drop data (price check drop line, Content value and
// Advisor drop sources) current without a new release. Once a day at most it reads the
// community wikis' Cargo API (tools/wiki-data.mjs: JSON only, one request at a time,
// half a second apart, plain User-Agent) and keeps the result in userData/wiki-data.
// The windows ask for /wiki-data/<game>/<file>.json; until a refresh has worked (or when
// the wiki is down or blocks us) they fall back to the copy bundled with the app.
// Wiki text is CC BY-NC-SA 3.0, credited where it is shown.
import { app, net } from 'electron'
import type { Server } from 'http'
import { existsSync, mkdirSync, statSync, promises as fsp, createReadStream } from 'fs'
import { join } from 'path'
import type { Logger } from './RemoteLogger'
import { noteData, registerData } from './data-status'
import { UA, buildWikiDrops, buildWikiContent, type WikiGame } from '../../tools/wiki-data.mjs'

const FILES = ['wiki-drops.json', 'wiki-content.json'] as const
const MAX_AGE_MS = 24 * 60 * 60 * 1000
// first check a few minutes after start (not while the app is busy starting), then
// every 6 hours for an app left open for days
const FIRST_CHECK_MS = 3 * 60 * 1000
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000
const MAX_BYTES = 8 * 1024 * 1024

export function wikiDataPath (url: string): { game: WikiGame, file: typeof FILES[number] } | null {
  const m = /^\/wiki-data\/(poe1|poe2)\/([\w-]+\.json)(?:\?.*)?$/.exec(url)
  if (!m) return null
  const file = FILES.find(f => f === m[2])
  return file ? { game: m[1] as WikiGame, file } : null
}

async function get (url: string): Promise<unknown> {
  const res = await net.fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, cache: 'no-store' } as RequestInit)
  if (!res.ok) throw new Error(`wiki answered ${res.status}`)
  const text = await res.text()
  if (text.length > MAX_BYTES) throw new Error('wiki answer too large')
  // a bot check page instead of JSON throws here
  return JSON.parse(text)
}

const wikiName = (g: WikiGame) => `Wiki drop data (${g === 'poe2' ? 'PoE2' : 'PoE1'})`

export class WikiData {
  private dir = join(app.getPath('userData'), 'wiki-data')
  private running = false

  constructor (server: Server, private logger: Logger) {
    server.addListener('request', (req, res) => {
      if (req.method !== 'GET' || !req.url?.startsWith('/wiki-data/')) return
      const p = wikiDataPath(req.url)
      const full = p ? join(this.dir, p.game, p.file) : undefined
      if (!full || !existsSync(full)) {
        res.statusCode = 404
        res.end()
        return
      }
      res.setHeader('content-type', 'application/json')
      res.setHeader('cache-control', 'no-cache')
      createReadStream(full)
        .on('error', () => { if (!res.headersSent) res.statusCode = 404; res.end() })
        .pipe(res)
    })
    for (const g of ['poe1', 'poe2'] as const) registerData(wikiName(g), 'the community wiki (Cargo API)', async () => { await this.check(true) })
    setTimeout(() => { void this.check() }, FIRST_CHECK_MS)
    setInterval(() => { void this.check() }, CHECK_EVERY_MS)
  }

  private age (game: WikiGame): number {
    let oldest = Infinity
    for (const f of FILES) {
      const full = join(this.dir, game, f)
      try { oldest = Math.min(oldest, statSync(full).mtimeMs) } catch { return Infinity }
    }
    return Date.now() - oldest
  }

  async check (force = false) {
    if (this.running) return
    this.running = true
    try {
      for (const game of ['poe1', 'poe2'] as const) {
        if (!force && this.age(game) < MAX_AGE_MS) continue
        try {
          const drops = await buildWikiDrops(game, get)
          const content = await buildWikiContent(game, get)
          const out = join(this.dir, game)
          mkdirSync(out, { recursive: true })
          for (const [file, data] of [['wiki-drops.json', drops], ['wiki-content.json', content]] as const) {
            const tmp = join(out, file + '.tmp')
            await fsp.writeFile(tmp, JSON.stringify(data))
            await fsp.rename(tmp, join(out, file))
          }
          noteData(wikiName(game), { ok: true })
          this.logger.write(`info [wiki-data] ${game} drop data refreshed from the wiki`)
        } catch (err) {
          // keep the last good copy (or the bundled one); tried again in 6 hours
          noteData(wikiName(game), { ok: false, error: (err as Error).message })
          this.logger.write(`warn [wiki-data] ${game} refresh failed: ${(err as Error).message}`)
        }
      }
    } finally {
      this.running = false
    }
  }
}
