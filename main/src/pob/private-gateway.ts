// Deathloom fork: the local stand-in for GitHub that Path of Building's sync talks to when
// private sharing is on (tested in tests/private-vault.test.mjs).
//
// SyncServer.lua speaks GitHub's API. Orbhoarder starts it with --test-base pointing here
// (http://127.0.0.1:<port>/<random>), so Pull and Push work as before while every file is
// encrypted on this PC before it goes to the login service, and decrypted after it comes back.
// Only this PC's sync can reach it: it listens on 127.0.0.1 only, under a random path.
//
// Paths: PoB's remote path is <root>/<player>/<file>. Your own files are stored without the
// player folder; friends who approved you appear as <root>/<their name>/<file>.
import * as http from 'http'
import * as crypto from 'crypto'
import { type PrivateVault, type VaultFile, type Friend, VaultError } from './private-vault'

export interface GatewayContext {
  // PoB's player folder name and repo root (BuildSync settings), read when a call comes in
  player: () => string
  root: () => string
  // the login service, for the device sign-in
  loginBase: string
  // 30 Dec 2026: the Discord name the sign-in answer carries, offered as "Post as" for milestones
  onDiscordName?: (name: string) => void
}

const BOARD_MARKER = '<!-- loot-goblin-board:v1 -->'
// Problem reports (SyncServer's 'report' job) also use GET/POST /issues. They must never
// become trade board listings that every signed-in player can read, so the gateway refuses
// them: only a board post (the board marker, no labels) goes to /v2/board.
const REPORT_MARKER = '<!-- loot-goblin-report:'
export const REPORT_REFUSED = 'Problem reports are not sent through private sharing'

// ---- pure helpers (tested) ------------------------------------------------------

const segs = (p: string) => p.split('/').filter(Boolean)
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

// Own file? <root>/<player>/<rest> -> { root, path: rest }
export function ownPath (remotePath: string, player: string, root: string): { root: string, path: string } | null {
  const s = segs(remotePath)
  const r = segs(root)
  for (let i = 0; i < r.length; i++) if (!s[i] || !same(s[i], r[i])) return null
  const at = r.length
  if (!s[at] || !same(s[at], player) || s.length < at + 2) return null
  return { root: r.join('/'), path: s.slice(at + 1).join('/') }
}

export function joinPath (...parts: string[]): string {
  return parts.flatMap(segs).join('/')
}

// A friend's name as a folder PoB accepts, never the player's own and never twice
export function folderNames (player: string, friends: Array<{ account: string, name: string }>): Map<string, string> {
  const used = new Set([player.toLowerCase()])
  const out = new Map<string, string>()
  for (const f of [...friends].sort((a, b) => a.account.localeCompare(b.account))) {
    let base = f.name.normalize('NFKD').replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/^[_.]+|[_.]+$/g, '').slice(0, 32) || 'Friend'
    if (base.startsWith('.')) base = 'Friend' + base
    let name = base
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}-${n}`
    used.add(name.toLowerCase())
    out.set(f.account, name)
  }
  return out
}

// ---- the server ---------------------------------------------------------------

interface Listed { file: VaultFile, keys: Record<string, string> }

export class PrivateGateway {
  private server: http.Server | null = null
  private secret = crypto.randomBytes(24).toString('base64url')
  private port = 0
  // from the last tree: plain sha -> file, own path -> file
  private bySha = new Map<string, Listed>()
  private own = new Map<string, VaultFile>()
  private ownLoaded = false
  private boardCache = new Map<number, any>()

  constructor (private vault: PrivateVault, private ctx: GatewayContext) {}

  // --test-base for SyncServer.lua
  get base (): string {
    if (!this.port) throw new Error('Private sharing gateway is not running')
    return `http://127.0.0.1:${this.port}/${this.secret}`
  }

  async start (): Promise<void> {
    if (this.server) return
    const server = http.createServer((req, res) => { void this.handle(req, res) })
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => resolve())
    })
    this.port = (server.address() as { port: number }).port
    this.server = server
  }

  stop () {
    this.server?.close()
    this.server = null
    this.port = 0
  }

  private async handle (req: http.IncomingMessage, res: http.ServerResponse) {
    const send = (status: number, body: unknown, raw = false) => {
      const data = raw ? body as Buffer : Buffer.from(JSON.stringify(body))
      res.writeHead(status, { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', 'Content-Length': data.length, 'Cache-Control': 'no-store' })
      res.end(data)
    }
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const prefix = '/' + this.secret
      // only the sync process Orbhoarder started knows the path; nothing else gets an answer
      if (!url.pathname.startsWith(prefix + '/') || req.headers.host !== `127.0.0.1:${this.port}`) {
        res.writeHead(404).end()
        return
      }
      const p = url.pathname.slice(prefix.length)
      const body = await readBody(req, 16 * 1024 * 1024)
      const out = await this.route(req.method ?? 'GET', p, url.searchParams, req.headers.authorization, body)
      send(out.status, out.body, out.raw)
    } catch (e) {
      if (e instanceof VaultError) send(e.status, { message: e.message })
      else send(500, { message: e instanceof Error ? e.message : 'Private sharing error' })
    }
  }

  // GitHub API -> /v2. Exposed for tests.
  async route (method: string, p: string, q: URLSearchParams, auth: string | undefined, body: Buffer): Promise<{ status: number, body: unknown, raw?: boolean }> {
    // device sign-in: straight to the login service's private-sharing sign-in
    if (method === 'POST' && (p === '/login/device/code' || p === '/login/oauth/access_token')) {
      const r = await fetch(this.ctx.loginBase.replace(/\/+$/, '') + '/v2' + p, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: body.toString('utf8')
      })
      const j = await r.json().catch(() => ({ error: 'server_error' })) as any
      if (typeof j?.access_token === 'string') this.vault.setToken(j.access_token)
      if (typeof j?.discord_name === 'string') {
        if (/^[A-Za-z0-9 -]{1,32}$/.test(j.discord_name)) this.ctx.onDiscordName?.(j.discord_name)
        delete j.discord_name // PoB doesn't need it
      }
      return { status: r.status, body: j }
    }
    const token = /^Bearer (\S+)$/i.exec(auth ?? '')?.[1]
    if (!token) return { status: 401, body: { message: 'Bad credentials' } }
    this.vault.setToken(token)

    let m: RegExpExecArray | null
    if (method === 'GET' && p === '/user') {
      await this.vault.keys() // says what is missing (setup, recovery code) before a sync starts
      return { status: 200, body: { login: this.ctx.player() } }
    }
    if (method === 'GET' && (m = /^\/orgs\/[^/]+\/repos$/.exec(p))) {
      return { status: 200, body: q.get('page') === '1' || !q.get('page') ? [{ name: 'private' }] : [] }
    }
    if ((m = /^\/repos\/([^/]+)\/([^/]+)(\/.*)?$/.exec(p))) {
      const rest = m[3] ?? ''
      if (method === 'GET' && rest === '') return { status: 200, body: { name: m[2], private: true, default_branch: 'main' } }
      if (method === 'GET' && /^\/git\/trees\/[^/]+$/.test(rest)) return { status: 200, body: await this.tree() }
      if (method === 'GET' && (m = /^\/git\/blobs\/([0-9a-f]{40})$/.exec(rest))) return await this.blob(m[1])
      if ((m = /^\/contents\/(.+)$/.exec(rest))) return await this.contents(method, decodeURIComponent(m[1]), body)
      if (rest.startsWith('/issues')) return await this.board(method, rest, q, body)
    }
    return { status: 404, body: { message: 'Not Found' } }
  }

  private async tree () {
    const player = this.ctx.player()
    const own = await this.vault.listOwn()
    const ownKeys = await this.vault.ownKeys()
    const friends = await this.vault.friends()
    const names = folderNames(player, friends)
    this.bySha.clear()
    this.own.clear()
    this.ownLoaded = true
    const tree: Array<{ path: string, type: 'blob', sha: string, size: number }> = []
    for (const f of own) {
      this.own.set(joinPath(f.meta.root, f.meta.path).toLowerCase(), f)
      this.bySha.set(f.meta.sha, { file: f, keys: ownKeys })
      tree.push({ path: joinPath(f.meta.root, player, f.meta.path), type: 'blob', sha: f.meta.sha, size: f.meta.size })
    }
    // a friend's files always go under your own root and their folder: the root they wrote is
    // ignored, so their files can't land in your own folder
    const myRoot = this.ctx.root()
    for (const fr of friends) {
      for (const f of await this.vault.listFriend(fr)) {
        if (!this.bySha.has(f.meta.sha)) this.bySha.set(f.meta.sha, { file: f, keys: fr.keys })
        tree.push({ path: joinPath(myRoot, names.get(fr.account)!, f.meta.path), type: 'blob', sha: f.meta.sha, size: f.meta.size })
      }
    }
    return { sha: 'private', tree, truncated: false }
  }

  private async blob (sha: string) {
    const hit = this.bySha.get(sha)
    if (!hit) return { status: 404, body: { message: 'Not Found (pull again)' } }
    return { status: 200, body: await this.vault.read(hit.file, hit.keys), raw: true }
  }

  private async ownFile (key: string): Promise<VaultFile | undefined> {
    if (!this.ownLoaded) {
      for (const f of await this.vault.listOwn()) this.own.set(joinPath(f.meta.root, f.meta.path).toLowerCase(), f)
      this.ownLoaded = true
    }
    return this.own.get(key)
  }

  private async contents (method: string, remotePath: string, body: Buffer) {
    const where = ownPath(remotePath, this.ctx.player(), this.ctx.root())
    if (!where) return { status: 403, body: { message: 'Only your own folder can be changed' } }
    const b = JSON.parse(body.toString('utf8') || '{}')
    const key = joinPath(where.root, where.path).toLowerCase()
    const cur = await this.ownFile(key)
    const claimed = typeof b.sha === 'string' ? b.sha : undefined
    if ((cur?.meta.sha ?? undefined) !== claimed) return { status: 409, body: { message: 'Changed elsewhere' } }
    if (method === 'PUT') {
      if (typeof b.content !== 'string') return { status: 422, body: { message: 'No content' } }
      const plain = Buffer.from(b.content, 'base64')
      const file = await this.vault.write(where.root, where.path, plain, cur?.rev ?? 0)
      this.own.set(key, file)
      return { status: cur ? 200 : 201, body: { content: { sha: file.meta.sha, path: remotePath } } }
    }
    if (method === 'DELETE') {
      if (!cur) return { status: 404, body: { message: 'Not Found' } }
      await this.vault.remove(cur.id, cur.rev)
      this.own.delete(key)
      return { status: 200, body: { commit: null } }
    }
    return { status: 405, body: { message: 'Not allowed' } }
  }

  // ---- friends' trade board: /v2/board in GitHub-issue shape ----------------------
  private async board (method: string, rest: string, q: URLSearchParams, body: Buffer) {
    const player = this.ctx.player()
    const issue = (l: any) => ({
      number: l.id,
      title: l.title,
      body: l.body,
      user: { login: l.mine ? player : l.name },
      comments: l.comments.length,
      created_at: new Date(l.created * 1000).toISOString(),
      updated_at: new Date(l.updated * 1000).toISOString()
    })
    let m: RegExpExecArray | null
    if (method === 'GET' && rest === '/issues') {
      // a report looks for its earlier issue by label; the board never asks by label
      if (q.has('labels')) return { status: 200, body: [] }
      if (q.get('page') && q.get('page') !== '1') return { status: 200, body: [] }
      const r = await (await this.vault.call('GET', '/board')).json() as any
      this.boardCache.clear()
      for (const l of r.listings) this.boardCache.set(l.id, l)
      return { status: 200, body: r.listings.map(issue) }
    }
    const b = JSON.parse(body.toString('utf8') || '{}')
    if (method === 'POST' && rest === '/issues') {
      const raw = String(b.body ?? '')
      const labelled = Array.isArray(b.labels) && b.labels.length > 0
      if (labelled || !raw.includes(BOARD_MARKER) || raw.includes(REPORT_MARKER)) return { status: 403, body: { message: REPORT_REFUSED } }
      const text = String(b.body ?? '').replace(BOARD_MARKER, '').trim()
      const r = await (await this.vault.call('POST', '/board', { json: { title: b.title, body: text + '\n\n' + BOARD_MARKER, name: player } })).json() as any
      return { status: 201, body: { number: r.id } }
    }
    if ((m = /^\/issues\/(\d+)\/comments$/.exec(rest))) {
      const n = Number(m[1])
      if (method === 'GET') {
        const l = this.boardCache.get(n)
        return { status: 200, body: (l?.comments ?? []).map((c: any) => ({ body: c.body, user: { login: c.mine ? player : c.name }, created_at: new Date(c.created * 1000).toISOString() })) }
      }
      if (method === 'POST') {
        await this.vault.call('POST', `/board/${n}/comments`, { json: { body: b.body, name: player } })
        return { status: 201, body: {} }
      }
    }
    if ((m = /^\/issues\/(\d+)$/.exec(rest))) {
      const n = Number(m[1])
      if (method === 'GET') {
        if (!this.boardCache.has(n)) await this.board('GET', '/issues', new URLSearchParams(), Buffer.alloc(0))
        const l = this.boardCache.get(n)
        return l ? { status: 200, body: issue(l) } : { status: 404, body: { message: 'Not Found' } }
      }
      if (method === 'PATCH' && b.state === 'closed') {
        await this.vault.call('POST', `/board/${n}/close`, { json: { reason: b.state_reason } })
        this.boardCache.delete(n)
        return { status: 200, body: { number: n, state: 'closed' } }
      }
    }
    return { status: 404, body: { message: 'Not Found' } }
  }
}

async function readBody (req: http.IncomingMessage, max: number): Promise<Buffer> {
  const parts: Buffer[] = []
  let n = 0
  for await (const c of req) {
    n += (c as Buffer).length
    if (n > max) throw new VaultError(413, 'Too big')
    parts.push(c as Buffer)
  }
  return Buffer.concat(parts)
}

export type { Friend }
export { PrivateVault, VaultError, cleanName } from './private-vault'
