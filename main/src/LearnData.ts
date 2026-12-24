// Deathloom fork (new-player mode, 22 Dec 2026): keeps Learn's glossary and lessons
// current without a new release. Once a day it reads renderer/public/data/learn/
// learn-poe1.json and learn-poe2.json from this repo (master for stable builds, dev for
// test builds). A copy that passes the checks in learn-refresh.ts is kept in
// userData/learn and served at /learn-data/; Learn falls back to the bundled copy.
import { app, net } from 'electron'
import type { Server } from 'http'
import { existsSync, readFileSync, promises as fsp } from 'fs'
import path from 'path'
import { LEARN_GAMES, keepLearn, learnDataUrl, learnFile, looksLikeLearn, type LearnGame } from './learn-refresh'
import { lootGoblinUserAgent } from './proxy'
import type { Logger } from './RemoteLogger'
import { noteData, registerData } from './data-status'

const nameOf = (game: LearnGame) => `Learn text (${game === 'poe2' ? 'PoE2' : 'PoE1'})`

const DAY_MS = 24 * 60 * 60 * 1000
const FIRST_CHECK_MS = 6 * 60 * 1000
const MAX_BYTES = 2 * 1024 * 1024
const TIMEOUT_MS = 60 * 1000

function revOf (file: string): number | undefined {
  try {
    if (!existsSync(file)) return undefined
    const r = (JSON.parse(readFileSync(file, 'utf8')) as { rev?: unknown }).rev
    return typeof r === 'number' ? r : undefined
  } catch { return undefined }
}

export class LearnData {
  private dir = path.join(app.getPath('userData'), 'learn')
  private busy = false

  constructor (server: Server, private logger: Logger) {
    server.addListener('request', (req, res) => {
      if (!req.url?.startsWith('/learn-data/')) return
      const m = /^\/learn-data\/learn-(poe1|poe2)\.json(\?|$)/.exec(req.url)
      if (req.method !== 'GET' || !m) { res.statusCode = 404; res.end(); return }
      fsp.readFile(path.join(this.dir, learnFile(m[1] as LearnGame)))
        .then(body => {
          res.setHeader('content-type', 'application/json')
          res.setHeader('cache-control', 'no-store')
          res.end(body)
        })
        .catch(() => { res.statusCode = 404; res.end() })
    })
    for (const game of LEARN_GAMES) registerData(nameOf(game), `this repo on GitHub (renderer/public/data/learn/${learnFile(game)})`, async () => { await this.checkGame(game) })
    setTimeout(() => { void this.check() }, FIRST_CHECK_MS)
    setInterval(() => { void this.check() }, DAY_MS)
  }

  private async check () {
    if (this.busy) return
    this.busy = true
    try {
      for (const game of LEARN_GAMES) await this.checkGame(game)
    } finally { this.busy = false }
  }

  private async checkGame (game: LearnGame) {
    const file = path.join(this.dir, learnFile(game))
    try {
      const bundled = revOf(path.join(__dirname, 'data/learn', learnFile(game)))
      // an app update can bring newer text than the copy saved earlier
      const cached = revOf(file)
      if (cached != null && !keepLearn(cached, bundled)) await fsp.rm(file, { force: true })

      const text = await this.getText(learnDataUrl(app.getVersion(), game))
      const d: unknown = JSON.parse(text)
      if (!looksLikeLearn(d, game)) throw new Error(`${game}: downloaded data failed the checks, kept the old copy`)
      noteData(nameOf(game), { ok: true, version: `rev ${d.rev}` })
      if (!keepLearn(d.rev, bundled)) return
      const old = existsSync(file) ? await fsp.readFile(file, 'utf8') : null
      if (old === text) return
      await fsp.mkdir(this.dir, { recursive: true })
      await fsp.writeFile(file + '.tmp', text)
      await fsp.rename(file + '.tmp', file)
      this.logger.write(`info [Learn] ${game} text updated (rev ${d.rev})`)
    } catch (e) {
      noteData(nameOf(game), { ok: false, error: (e as Error).message })
      this.logger.write(`warn [Learn] ${(e as Error).message}`)
    }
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
