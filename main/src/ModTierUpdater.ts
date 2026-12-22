// Deathloom fork (mod tiers that keep up with game patches): the price check's tier
// list and spawn weights come from RePoE's export of the game files. The release
// ships a copy; this refreshes it by itself when RePoE publishes a newer export
// (after a game patch), so no new Orbhoarder release is needed.
//
// Polite by design: one tiny version.txt request per game a day; the big files
// (~45 MB PoE1, ~22 MB PoE2) are only downloaded when that version changes. The
// result (< 1 MB) is kept in userData/mod-tiers and served at /live-data/.
// Only public game data from raw.githubusercontent.com; no GGG endpoints.
import { app, net } from 'electron'
import type { Server } from 'http'
import { existsSync, readFileSync, promises as fsp } from 'fs'
import path from 'path'
import { buildModTiers, compareVersions, looksComplete, type RepoeBase, type RepoeMod } from './mod-tiers-build'
import { lootGoblinUserAgent } from './proxy'
import type { Logger } from './RemoteLogger'
import { noteData, registerData } from './data-status'

type Game = 'poe1' | 'poe2'

const RAW = 'https://raw.githubusercontent.com/repoe-fork/'
const REPO: Record<Game, string> = {
  poe1: RAW + 'repoe-fork.github.io/master/',
  poe2: RAW + 'poe2/master/'
}
const BUNDLED: Record<Game, string> = {
  poe1: 'data/mod-tiers.json',
  poe2: 'data/poe2/mod-tiers.json'
}
const DAY_MS = 24 * 60 * 60 * 1000
const FIRST_CHECK_MS = 3 * 60 * 1000
const MAX_DOWNLOAD = 150_000_000
const TIMEOUT_MS = 5 * 60 * 1000

function versionOf (source: unknown): string | undefined {
  const m = typeof source === 'string' ? /^RePoE (\d[\d.]*)$/.exec(source) : null
  return m?.[1]
}

const modName = (g: Game) => `Mod tiers (${g === 'poe2' ? 'PoE2' : 'PoE1'})`

export class ModTierUpdater {
  private dir = path.join(app.getPath('userData'), 'mod-tiers')
  private busy = false

  constructor (private logger: Logger) {}

  // GET /live-data/mod-tiers-poe1.json | -poe2.json: the refreshed copy, or 404
  // (the page then uses the bundled one).
  addRoutes (server: Server) {
    server.addListener('request', (req, res) => {
      if (!req.url?.startsWith('/live-data/')) return
      const m = /^\/live-data\/mod-tiers-(poe1|poe2)\.json(\?|$)/.exec(req.url)
      if (req.method !== 'GET' || !m) { res.statusCode = 404; res.end(); return }
      fsp.readFile(this.file(m[1] as Game))
        .then(body => {
          res.setHeader('content-type', 'application/json')
          res.setHeader('cache-control', 'no-store')
          res.end(body)
        })
        .catch(() => { res.statusCode = 404; res.end() })
    })
  }

  start () {
    for (const g of ['poe1', 'poe2'] as const) registerData(modName(g), 'RePoE on GitHub', async () => { await this.checkAll() })
    setTimeout(() => { void this.checkAll() }, FIRST_CHECK_MS)
    setInterval(() => { void this.checkAll() }, DAY_MS)
  }

  private file (game: Game) {
    return path.join(this.dir, `${game}.json`)
  }

  private readVersion (file: string): string | undefined {
    try {
      if (!existsSync(file)) return undefined
      return versionOf((JSON.parse(readFileSync(file, 'utf8')) as { source?: string }).source)
    } catch { return undefined }
  }

  private async checkAll () {
    if (this.busy) return
    this.busy = true
    try {
      for (const game of ['poe1', 'poe2'] as const) {
        try { await this.check(game); noteData(modName(game), { ok: true, version: this.readVersion(this.file(game)) }) } catch (e) {
          noteData(modName(game), { ok: false, error: (e as Error).message })
          this.logger.write(`warn [ModTiers] ${game}: ${(e as Error).message}`)
        }
      }
    } finally { this.busy = false }
  }

  private async check (game: Game) {
    const bundled = this.readVersion(path.join(__dirname, BUNDLED[game]))
    const cached = this.readVersion(this.file(game))
    // An app update can bring a newer copy than the one saved earlier.
    if (cached && bundled && compareVersions(cached, bundled) <= 0) {
      await fsp.rm(this.file(game), { force: true })
    }
    const remote = (await this.getText(REPO[game] + 'version.txt', 1000)).trim()
    if (!/^\d[\d.]*$/.test(remote)) throw new Error('unexpected version.txt')
    if (bundled && compareVersions(remote, bundled) <= 0) return
    if (cached && compareVersions(remote, cached) <= 0) return

    this.logger.write(`info [ModTiers] ${game}: RePoE ${remote} (have ${cached ?? bundled ?? 'none'}), downloading`)
    const mods = JSON.parse(await this.getText(REPO[game] + 'data/mods.json', MAX_DOWNLOAD)) as Record<string, RepoeMod>
    const bases = JSON.parse(await this.getText(REPO[game] + 'data/base_items.json', MAX_DOWNLOAD)) as Record<string, RepoeBase>
    const out = buildModTiers(mods, bases, `RePoE ${remote}`)
    if (!looksComplete(out)) throw new Error('downloaded data looks incomplete, kept the old copy')
    await fsp.mkdir(this.dir, { recursive: true })
    const tmp = this.file(game) + '.tmp'
    await fsp.writeFile(tmp, JSON.stringify(out))
    await fsp.rename(tmp, this.file(game))
    this.logger.write(`info [ModTiers] ${game}: updated to RePoE ${remote} (${Object.keys(out.bases).length} bases)`)
  }

  private async getText (url: string, maxBytes: number): Promise<string> {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
    try {
      const res = await net.fetch(url, {
        signal: ctl.signal,
        cache: 'no-store',
        headers: { 'user-agent': lootGoblinUserAgent() }
      })
      if (!res.ok) throw new Error(`${url.slice(RAW.length)}: HTTP ${res.status}`)
      const len = Number(res.headers.get('content-length'))
      if (len > maxBytes) throw new Error(`${url.slice(RAW.length)}: too large`)
      const text = await res.text()
      if (text.length > maxBytes) throw new Error(`${url.slice(RAW.length)}: too large`)
      return text
    } finally { clearTimeout(timer) }
  }
}
