// Deathloom fork: build sync from Orbhoarder.
//
// Runs Path of Building's src\SyncServer.lua (headless, PoB itself isn't
// loaded) for each sync job: sign in with GitHub (device flow), Pull, Push,
// Sync now, player folder and auto sync. It uses PoB's own BuildSync.json and
// the Windows Credential Manager sign-in, so the PoB window and Orbhoarder
// share one sign-in and one sync state.
//
// Auto sync (PoB's "Sync automatically" setting): a quiet Pull when Orbhoarder
// starts, and a quiet Push a few seconds after Orbhoarder changes a file in
// the player folder (import, active build).

import * as os from 'os'
import { spawn, type ChildProcess } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'
import { app, clipboard, shell } from 'electron'
import { PrivateSharing } from './PrivateSharing'
import type { PobSyncState, PobSyncStatus, IpcEventPayload } from '../../../ipc/types'
import type { ServerEvents } from '../server'
import type { Logger } from '../RemoteLogger'
import type { PobImpact } from './PobImpact'
import { openWebLink } from '../safe-open'
import { isCodeError } from '../ErrorReporter'
import { PullDiffStore, takeSnapshot, type Snapshot } from './pull-diff'
import { realFileInside } from './BuildFiles'
import { parseBuildXml } from './build-xml'
import { pob2UserDir, pob2BuildsFolder } from './Pob2Lite'
import { pobUserDir } from './defaults'
import { poe2SyncFile, looseBuildMoves } from './poe2-sync'
import { pickLogin, signInHost, discordLoginAvailable, withoutSyncState, type SyncLogin } from './discord-login'

const REPLY_PREFIX = '@pob '
const START_TIMEOUT = 30_000
const SHORT_TIMEOUT = 60_000
// a first Pull of many builds is one request per file
const LONG_TIMEOUT = 15 * 60_000
const AUTO_PUSH_DELAY = 8_000

type SyncOp = IpcEventPayload<'CLIENT->MAIN::pob-sync'>

interface Device {
  code: string
  interval: number
  expiresAt: number
  timer: NodeJS.Timeout | null
}

export class PobSync {
  private state: PobSyncState = { busy: null, status: null, signIn: null, last: null }
  // Deathloom fork: for the health check
  get signedIn (): boolean { return this.state.status?.signedIn === true }
  // one SyncServer job at a time
  private queue: Promise<unknown> = Promise.resolve()
  private device: Device | null = null
  private pushTimer: NodeJS.Timeout | null = null
  // Deathloom fork (PoE2 wave 5): one first Pull per game per app start
  private startupDone = new Set<string>()
  private lastPobDir = ''
  // Deathloom fork (Q22): old copies of friends' builds a Pull changed (PoE2: own store)
  private diffs1 = new PullDiffStore(path.join(app.getPath('userData'), 'pull-diff'))
  private diffs2 = new PullDiffStore(path.join(app.getPath('userData'), 'pull-diff-poe2'))
  private get diffs () { return this.impact.isPoe2() ? this.diffs2 : this.diffs1 }
  private changesLoaded = false
  // Deathloom fork: Discord or GitHub sign-in (discord-login.ts); undefined = not picked yet
  private loginFile = path.join(app.getPath('userData'), 'sync-login.json')
  private loginSaved: SyncLogin | undefined = this.readLogin()
  // the repoPrefix (private builds) GitHub sign-in had before switching to Discord
  private githubPrefix: string | undefined = this.readLoginFile()?.githubPrefix

  constructor (
    private server: ServerEvents,
    private logger: Logger,
    private impact: PobImpact
  ) {
    this.privateSharing = this.makePrivateSharing()
    this.server.onEventAnyClient('CLIENT->MAIN::pob-sync', (req) => {
      void this.handle(req)
    })
    this.server.onEventAnyClient('CLIENT->MAIN::pob-pull-diff', ({ requestId, id }) => {
      const send = this.server.replyTo()
      this.pullDiff(id).then(
        (r) => { send({ name: 'MAIN->CLIENT::pob-pull-diff', payload: { requestId, ok: true, ...r } }) },
        (err: Error) => { send({ name: 'MAIN->CLIENT::pob-pull-diff', payload: { requestId, ok: false, error: err.message } }) })
    })
  }

  private readLoginFile (): { login?: unknown, githubPrefix?: string } | undefined {
    try {
      const v = JSON.parse(fs.readFileSync(this.loginFile, 'utf8'))
      if (!v || typeof v !== 'object') return undefined
      return { login: v.login, githubPrefix: v.githubPrefix === '' || v.githubPrefix === 'builds-' ? v.githubPrefix : undefined }
    } catch { return undefined }
  }

  private readLogin (): SyncLogin | undefined {
    const v = this.readLoginFile()?.login
    return v === 'github' || v === 'discord' ? v : undefined
  }

  private saveLogin (login: SyncLogin) {
    this.loginSaved = login
    try { fs.writeFileSync(this.loginFile, JSON.stringify({ login, githubPrefix: this.githubPrefix })) } catch (err) {
      this.logger.write(`warn [PoB sync] couldn't save the sign-in choice: ${(err as Error).message}`)
    }
  }

  private get login (): SyncLogin {
    return pickLogin()
  }

  // Discord sign-in needs the login service and a Path of Building whose SyncServer.lua keeps
  // the Discord sign-in apart from the PoB window's GitHub one (--session-target)
  private sessionTargetOk = new Map<string, boolean>()
  private discordReady (): boolean {
    if (!discordLoginAvailable()) return false
    const pobDir = this.pobDir()
    if (!pobDir) return false
    const file = path.join(pobDir, 'src', 'SyncServer.lua')
    let key = file
    try { key += ':' + String(fs.statSync(file).mtimeMs) } catch { return false }
    let ok = this.sessionTargetOk.get(key)
    if (ok === undefined) {
      try { ok = fs.readFileSync(file, 'utf8').includes('--session-target') } catch { ok = false }
      this.sessionTargetOk.set(key, ok)
    }
    return ok
  }

  // First run with Discord sign-in available. The status here comes from the GitHub sign-in
  // (run() passes no Discord options until a pick is saved), so a GitHub user keeps GitHub
  private firstPick () {
    const login = this.login
    if (login === 'discord') this.githubPrefix = this.state.status?.settings.repoPrefix === '' ? '' : 'builds-'
    this.saveLogin(login)
  }

  private loginInfo () {
    return { mode: this.login, available: this.discordReady() }
  }

  // Discord: one shared repo (access is the Discord role), so no per-player repos
  private async sharedRepoForDiscord () {
    if (this.login !== 'discord' || !this.state.status?.settings.repoPrefix) return
    const [reply] = await this.run([{ cmd: 'configure', repoPrefix: '' }])
    this.setStatus(reply)
    this.impact.refreshDefaults()
  }

  // Deathloom fork (Q22): the builds folder Pull writes to, and your own folder (left out)
  private diffFolders (): { buildsDir: string, own: string } | null {
    const st = this.state.status
    const cfg = this.impact.isPoe2() ? this.impact.resolvedForGame() : this.impact.resolved()
    const buildsDir = st?.buildPath || cfg?.buildsDir
    if (!buildsDir) return null
    return { buildsDir, own: st?.settings.player || cfg?.player || '' }
  }

  private async pullDiff (id: unknown) {
    const old = typeof id === 'string' ? await this.diffs.oldText(id) : null
    if (!old) throw new Error('That change is no longer kept (Pull again or clear the list)')
    const f = this.diffFolders()
    if (!f) throw new Error('Missing in settings: Builds folder')
    const full = await realFileInside(f.buildsDir, old.change.rel).catch(() => undefined)
    if (full === null) throw new Error('Not in your builds folder')
    const st = full ? await fs.promises.stat(full).catch(() => null) : null
    if (!full || !st?.isFile()) throw new Error(`Build not found: ${old.change.name} (deleted or renamed since)`)
    if (st.size > 8 * 1024 * 1024) throw new Error(`Build file too big: ${old.change.name}`)
    return {
      change: old.change,
      before: old.text == null ? undefined : parseBuildXml(old.text),
      after: parseBuildXml(await fs.promises.readFile(full, 'utf8'))
    }
  }

  private async loadChanges () {
    if (this.changesLoaded) return
    this.changesLoaded = true
    this.state = { ...this.state, changes: await this.diffs.list() }
  }

  private publish (patch: Partial<PobSyncState> = {}) {
    this.state = { ...this.state, ...patch }
    this.state.login = this.loginInfo()
    this.server.sendEventTo('broadcast', {
      name: 'MAIN->CLIENT::pob-sync-state',
      payload: this.state
    })
  }

  // Settings arrived or changed: read the sync status; once per app start, Pull.
  // force: Orbhoarder's PoB was just updated in the same folder (new SyncServer.lua, e.g. the
  // one that makes Discord sign-in available), so read the status again
  configure (force = false) {
    const game = this.impact.isPoe2() ? 'poe2' : 'poe1'
    // keyed on the game too: before PoB-PoE2 is set up both games can use PoE1's PoB folder
    const key = `${game}|${this.pobDir()}`
    if (!force && key === this.lastPobDir && this.state.status) return
    if (key !== this.lastPobDir) {
      // Deathloom fork (PoE2 wave 5): other game (or other PoB): its own sync state and changes
      this.changesLoaded = false
      this.state = { ...this.state, status: null, last: null, changes: [], loose: undefined, mismatch: undefined }
      // work started for the other game doesn't carry over (auto Push, a sign-in in progress)
      if (this.lastPobDir) {
        if (this.pushTimer) { clearTimeout(this.pushTimer); this.pushTimer = null }
        if (this.device) { this.stopDevice(); this.state = { ...this.state, signIn: null } }
      }
    }
    this.lastPobDir = key
    void this.enqueue(async () => {
      await this.loadChanges()
      await this.refreshStatus()
      const st = this.state.status
      // first run with Discord sign-in available: remember the pick (GitHub if signed in already)
      if (st && this.loginSaved === undefined && this.discordReady()) this.firstPick()
      if (st && game === 'poe1' && this.login === 'github') await this.privateByDefault(st)
      if (st) await this.sharedRepoForDiscord()
      if (!this.startupDone.has(game) && st) {
        this.startupDone.add(game)
        if (st.signedIn && st.prefs.autoSync) {
          await this.runSync('pull', true)
        }
      }
    })
  }

  // Orbhoarder changed a file in the player folder: Push it soon (auto sync)
  schedulePush () {
    const st = this.state.status
    if (!st?.signedIn || !st.prefs.autoSync || !st.settings.player) return
    if (this.pushTimer) clearTimeout(this.pushTimer)
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null
      void this.enqueue(async () => { await this.runSync('push', true) })
    }, AUTO_PUSH_DELAY)
  }

  // PoE2: PoB-PoE2, which carries Orbhoarder's pinned SyncServer.lua (POB2_HELPER_FILES), so
  // PoE2 sharing doesn't depend on PoE1's PoB (only downloaded once PoE1 is played, so it can
  // be missing or out of date, e.g. without --session-target for Discord sign-in).
  // PoE1's PoB only while PoB-PoE2 isn't set up yet.
  private pobDir () {
    if (this.impact.isPoe2()) {
      const pob2 = this.impact.resolvedForGame()?.pobDir
      if (pob2) return pob2
    }
    return this.impact.resolved()?.pobDir ?? this.impact.pobDir()
  }

  private enqueue (work: () => Promise<void>) {
    const next = this.queue.then(work).catch((err: Error) => {
      this.logger.write(`error [PoB sync] ${err.message}`)
      this.publish({ busy: null, error: err.message })
    })
    this.queue = next
    return next
  }

  private async handle (req: SyncOp) {
    await this.loadChanges()
    switch (req.op) {
      case 'clearChanges':
        await this.diffs.clear()
        this.publish({ changes: [] })
        return
      case 'status':
        // answer at once with what we have, then refresh
        this.publish()
        await this.enqueue(async () => { await this.refreshStatus() })
        return
      case 'signIn':
        await this.enqueue(async () => { await this.startSignIn() })
        return
      case 'cancelSignIn':
        this.stopDevice()
        this.publish({ signIn: null, busy: null })
        return
      case 'signOut':
        this.stopDevice()
        await this.enqueue(async () => {
          const [reply] = await this.run([{ cmd: 'signOut' }])
          this.setStatus(reply)
          this.publish({ notice: undefined })
        })
        return
      case 'setLogin':
        // GitHub sign-in is gone (13 Dec 2026): only Discord
        if (req.login !== 'discord') return
        this.stopDevice()
        await this.enqueue(async () => {
          if (req.login === this.login) return
          // Discord is only offered with a Path of Building that keeps the two sign-ins apart
          // (discordReady), so switching signs nobody out; each sign-in stays for switching back
          if (req.login === 'discord') this.githubPrefix = this.state.status?.settings.repoPrefix === '' ? '' : 'builds-'
          this.saveLogin(req.login!)
          await this.sharedRepoForDiscord()
          // back to GitHub: private builds again if they were on before
          if (req.login === 'github' && this.githubPrefix !== undefined && this.state.status?.settings.repoPrefix !== this.githubPrefix) {
            const [r2] = await this.run([{ cmd: 'configure', repoPrefix: this.githubPrefix }])
            this.setStatus(r2)
            this.impact.refreshDefaults()
          }
          const [r3] = await this.run([{ cmd: 'status' }])
          this.setStatus(r3)
          this.logger.write(`info [PoB sync] sign-in switched to ${req.login!}`)
          this.publish({ signIn: null, busy: null, notice: undefined })
        })
        return
      case 'configure':
        await this.enqueue(async () => {
          const repoPrefix = req.repoPrefix === undefined ? undefined
            : req.repoPrefix === '' ? '' : (req.repoPrefix === 'builds-' && this.login === 'github') ? 'builds-' : undefined
          const [reply] = await this.run([{ cmd: 'configure', player: req.player, autoSync: req.autoSync, repoPrefix }])
          this.setStatus(reply)
          this.impact.refreshDefaults()
          this.publish({ error: undefined })
        })
        return
      case 'shareLoose':
        await this.enqueue(async () => { await this.shareLoose() })
        return
      case 'pull':
      case 'push':
      case 'syncNow':
        await this.enqueue(async () => { await this.runSync(req.op as 'pull' | 'push' | 'syncNow', false) })
    }
  }

  // Once per install: switch existing installs to private per-player repos
  // (the group switched on 14 Nov 2026; new installs get it from PoB's default).
  // Afterwards it's the player's choice again (Private builds tick box).
  private async privateByDefault (st: PobSyncStatus) {
    const marker = path.join(app.getPath('userData'), 'private-builds-default.v1')
    if (fs.existsSync(marker)) return
    // older PoB without per-player repos: try again after it updates
    if (typeof st.settings?.repoPrefix !== 'string') return
    try {
      if (st.settings.repoPrefix === '' && (st.settings.owner ?? 'POE-Builds') === 'POE-Builds') {
        const [reply] = await this.run([{ cmd: 'configure', repoPrefix: 'builds-' }])
        this.setStatus(reply)
        this.impact.refreshDefaults()
        this.logger.write('info [PoB sync] switched to private builds (per player)')
      }
      fs.writeFileSync(marker, new Date().toISOString())
    } catch (err) {
      this.logger.write(`warn [PoB sync] couldn't switch to private builds: ${(err as Error).message}`)
    }
  }

  // Deathloom fork (PoE2 wave 5): PoB-PoE2 saves builds into the build folder itself,
  // Push uploads only <builds>\<player>. Builds still lying loose there (PoE2 only).
  private async looseBuilds (): Promise<{ buildsDir: string, player: string, moves: Array<{ name: string, skip?: 'exists' }> } | null> {
    if (!this.impact.isPoe2()) return null
    const player = this.state.status?.settings.player ?? ''
    const buildsDir = pob2BuildsFolder()
    if (!player || !/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(player)) return null
    const names = async (dir: string) => (await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => []))
      .filter(e => e.isFile()).map(e => e.name)
    return { buildsDir, player, moves: looseBuildMoves(await names(buildsDir), await names(path.join(buildsDir, player))) }
  }

  private async publishLoose () {
    const l = await this.looseBuilds().catch(() => null)
    this.publish({ loose: l ? l.moves.filter(m => !m.skip).length : undefined })
  }

  // "Share my PoE2 builds": move the loose builds into your player folder (Push uploads it)
  private async shareLoose () {
    const l = await this.looseBuilds()
    if (!l) throw new Error('Set your player folder first (and switch to PoE2).')
    await fs.promises.mkdir(path.join(l.buildsDir, l.player), { recursive: true })
    let moved = 0
    for (const m of l.moves) {
      if (m.skip) continue
      const from = await realFileInside(l.buildsDir, m.name).catch(() => null)
      if (!from) continue
      const to = path.join(l.buildsDir, l.player, m.name)
      if (fs.existsSync(to)) continue
      await fs.promises.rename(from, to)
      moved += 1
    }
    const skipped = l.moves.filter(m => m.skip).length
    this.logger.write(`info [PoB sync] PoE2: moved ${moved} build(s) into the player folder${skipped ? `, ${skipped} skipped (name taken)` : ''}`)
    this.impact.refreshDefaults()
    this.publish({ notice: `Moved ${moved} build${moved === 1 ? '' : 's'} into your folder "${l.player}"${skipped ? ` (${skipped} left: a build of that name is already there)` : ''}. Path of Building (PoE2) shows them in that folder.` })
    await this.publishLoose()
    this.schedulePush()
  }

  // Once per game on this PC: forget the old GitHub sync's record of synced files (see
  // withoutSyncState), so the first private Pull keeps the player's builds and Push uploads them
  private startPrivateOnce () {
    const game = this.impact.isPoe2() ? 'poe2' : 'poe1'
    const marker = path.join(app.getPath('userData'), `private-sync-start.v1-${game}`)
    if (fs.existsSync(marker)) return
    const file = game === 'poe2'
      ? path.join(pob2UserDir(), 'BuildSync.json')
      : path.join(pobUserDir({ isPackaged: app.isPackaged, resourcesPath: process.resourcesPath, documents: app.getPath('documents') }, this.impact.pobDir()), 'BuildSync.json')
    try {
      let text: string | null = null
      try { text = fs.readFileSync(file, 'utf8') } catch {}
      const next = withoutSyncState(text)
      if (next != null) {
        fs.writeFileSync(file + '.lg-tmp', next, 'utf8')
        fs.renameSync(file + '.lg-tmp', file)
        this.logger.write(`info [PoB sync] first private sync (${game}): cleared the old GitHub sync record, so your builds upload`)
      }
      fs.writeFileSync(marker, new Date().toISOString())
    } catch (err) {
      // tried again on the next run (no marker)
      this.logger.write(`warn [PoB sync] couldn't clear the old GitHub sync record: ${(err as Error).message}`)
    }
  }

  // PoE2: PoB-PoE2's BuildSync.json (first time from PoE1's sync settings; root "poe2")
  private preparePoe2SyncFile () {
    const userDir = pob2UserDir()
    const file = path.join(userDir, 'BuildSync.json')
    const read = (f: string) => { try { return fs.readFileSync(f, 'utf8') } catch { return null } }
    const poe1 = read(path.join(pobUserDir({ isPackaged: app.isPackaged, resourcesPath: process.resourcesPath, documents: app.getPath('documents') }, this.impact.pobDir()), 'BuildSync.json'))
    const next = poe2SyncFile(poe1, read(file), pob2BuildsFolder())
    if (next == null) return
    fs.mkdirSync(userDir, { recursive: true })
    fs.writeFileSync(file + '.lg-tmp', next, 'utf8')
    fs.renameSync(file + '.lg-tmp', file)
  }

  private async refreshStatus () {
    try {
      const [reply] = await this.run([{ cmd: 'status' }])
      this.setStatus(reply)
      this.publish({ error: undefined })
    } catch (err) {
      this.publish({ status: null, error: (err as Error).message })
    }
  }

  private setStatus (reply: any) {
    const status: PobSyncStatus = {
      credAvailable: reply.credAvailable === true,
      signedIn: reply.signedIn === true,
      login: reply.login ?? undefined,
      usingToken: reply.usingToken === true,
      settings: reply.settings,
      prefs: reply.prefs,
      buildPath: String(reply.buildPath ?? '')
    }
    this.publish({ status, mismatch: this.mismatch(status) })
    if (this.impact.isPoe2()) void this.publishLoose()
  }

  // Orbhoarder's builds folder / player vs. what PoB syncs
  // Orbhoarder and PoB disagree on where your builds are. Only a setting the user made can
  // cause that (empty settings follow PoB), so the advice always names that setting.
  private mismatch (st: PobSyncStatus): string | undefined {
    if (!st.buildPath) return undefined
    const poe2 = this.impact.isPoe2()
    const raw = this.impact.rawSettings()
    // no Builds folder setting (PoE2 has none): read builds where PoB syncs them
    if (poe2 || !raw?.buildsDir) this.impact.followSyncedBuilds(st.buildPath)
    if (poe2) return undefined // PoE2's folder and player both come from PoB (PoE2) itself
    const cfg = this.impact.resolved()
    if (!cfg) return undefined
    const norm = (p: string) => {
      const out = path.resolve(p).replace(/[\\/]+$/, '')
      return process.platform === 'win32' ? out.toLowerCase() : out
    }
    if (raw?.buildsDir && cfg.buildsDir && norm(cfg.buildsDir) !== norm(st.buildPath)) {
      return `PoE1: Orbhoarder reads builds from ${cfg.buildsDir}, but Path of Building (PoE1) syncs ${st.buildPath}. ` +
        'To fix it, clear Builds folder under Path of Building (PoE1) in Settings → Path of Building.'
    }
    if (raw?.player && st.settings.player && cfg.player && cfg.player !== st.settings.player) {
      return `PoE1: Orbhoarder reads your builds from the player folder "${cfg.player}", but build sharing uploads "${st.settings.player}". ` +
        'To fix it, clear Player folder under Path of Building (PoE1) in Settings → Path of Building, or set Player folder here to the same name.'
    }
    return undefined
  }

  private async runSync (op: 'pull' | 'push' | 'syncNow', auto: boolean) {
    const title = op === 'pull' ? 'Pull' : op === 'push' ? 'Push' : 'Sync now'
    this.publish({ busy: op === 'push' ? 'Pushing…' : 'Pulling…' })
    try {
      await this.loadChanges()
      // Deathloom fork (Q22): friends' builds as they are before this Pull
      const folders = op === 'push' ? null : this.diffFolders()
      let before: Snapshot | null = null
      if (folders) before = await takeSnapshot(folders.buildsDir, folders.own).catch(() => null)
      const [reply] = await this.run([{ cmd: op }], (text) => { this.publish({ busy: text }) })
      this.setStatus(reply)
      const lines = Array.isArray(reply.lines) ? reply.lines.map(String) : []
      const success = reply.success === true
      this.logger.write(`${success ? 'info' : 'warn'} [PoB sync] ${title}${auto ? ' (auto)' : ''}: ${lines.join(' / ')}`)
      let changes = this.state.changes
      if (folders && before) {
        changes = await this.diffs.record(before, folders.buildsDir, folders.own).catch((err: Error) => {
          this.logger.write(`warn [PoB sync] build diff: ${err.message}`)
          return changes
        })
      }
      this.publish({ busy: null, error: undefined, changes, last: { time: Date.now(), title, success, auto, lines } })
    } catch (err) {
      this.publish({ busy: null, last: { time: Date.now(), title, success: false, auto, lines: [(err as Error).message] } })
    }
  }

  // Problem report (ErrorReporter): only when signed in; runs after any sync job
  async report (r: { key: string, title: string, body: string, seen: string }): Promise<{ sent: boolean, reason?: string }> {
    if (!this.state.status?.signedIn) return { sent: false, reason: 'not signed in' }
    let out: { sent: boolean, reason?: string } = { sent: false, reason: 'not run' }
    await this.enqueue(async () => {
      const [reply] = await this.run([{ cmd: 'report', ...r }])
      out = { sent: reply.sent === true, reason: reply.reason ? String(reply.reason) : undefined }
    })
    return out
  }

  // A cheap signed request through the sharing gateway, so private sharing gets a fresh
  // sign-in token. It is the old trade board's list call (the board itself went on
  // 22 Dec 2026); before the Worker's board endpoints are removed, switch this to
  // another signed call.
  private async refreshSignIn (req: Record<string, unknown>): Promise<any> {
    const job = this.queue.then(async () => await this.run([{ cmd: 'board', ...req }]))
    this.queue = job.catch(() => {})
    const [reply] = await job
    return reply
  }

  // Deathloom fork: private build sharing (PrivateSharing.ts)
  // made in the constructor (needs server and logger)
  readonly privateSharing: PrivateSharing

  private makePrivateSharing () {
    return new PrivateSharing(this.server, this.logger, {
    login: () => this.login,
    pobDir: () => this.pobDir(),
    player: () => this.state.status?.settings.player ?? '',
    root: () => this.state.status?.settings.root ?? '',
    // a cheap signed call goes through the gateway with a fresh sign-in
      touch: async () => { await this.refreshSignIn({ op: 'list' }).catch(() => {}) }
    })
  }

  // Lua errors from SyncServer (code bugs, not "not signed in" messages)
  onCodeError: (message: string) => void = () => {}

  // ---- Sign in with GitHub (device flow) --------------------------------
  private async startSignIn () {
    this.stopDevice()
    if (this.loginSaved === undefined && this.discordReady()) this.firstPick()
    this.publish({ busy: this.login === 'discord' ? 'Contacting the sign-in service…' : 'Contacting GitHub…', notice: undefined })
    const [reply] = await this.run([{ cmd: 'signInStart' }])
    const expiresAt = Date.now() + Number(reply.expiresIn ?? 900) * 1000
    this.device = { code: reply.deviceCode, interval: Number(reply.interval ?? 5), expiresAt, timer: null }
    this.publish({
      busy: null,
      signIn: { userCode: reply.userCode, verificationUri: reply.verificationUri, expiresAt }
    })
    // like PoB: the code is on the clipboard and GitHub (or the Discord sign-in page) opens in the browser
    await clipboard.writeText(String(reply.userCode)).catch(() => { /* code is shown in the panel too */ })
    openWebLink(String(reply.verificationUri), signInHost(this.login))
    this.schedulePoll()
  }

  private schedulePoll () {
    const d = this.device
    if (!d) return
    d.timer = setTimeout(() => {
      d.timer = null
      void this.enqueue(async () => { await this.poll(d) })
    }, d.interval * 1000)
  }

  private async poll (d: Device) {
    if (this.device !== d) return
    if (Date.now() >= d.expiresAt) {
      this.stopDevice()
      this.publish({ signIn: null, notice: 'The sign-in code expired before it was approved. Start the sign-in again.' })
      return
    }
    let reply
    try {
      [reply] = await this.run([{ cmd: 'signInPoll', deviceCode: d.code }])
    } catch (err) {
      // network trouble: keep trying until the code expires
      this.logger.write(`warn [PoB sync] sign-in poll: ${(err as Error).message}`)
      if (this.device === d) this.schedulePoll()
      return
    }
    if (this.device !== d) return
    if (reply.state === 'pending') {
      this.schedulePoll()
    } else if (reply.state === 'slow_down') {
      d.interval = Number(reply.interval) || d.interval + 5
      this.schedulePoll()
    } else if (reply.state === 'done') {
      this.stopDevice()
      this.logger.write(`info [PoB sync] signed in as ${String(reply.login)}`)
      this.publish({ signIn: null, notice: reply.hint ? String(reply.hint) : undefined })
      await this.refreshStatus()
      this.impact.refreshDefaults()
      if (this.state.status?.prefs.autoSync && !reply.hint) {
        await this.runSync('pull', false)
      }
    } else {
      this.stopDevice()
      this.publish({ signIn: null, notice: `Sign-in failed: ${String(reply.error ?? 'unknown error')}` })
    }
  }

  // The SyncServer process running now and the PoB folder it runs from
  private current: { proc: ChildProcess, pobDir: string, replacing: boolean } | null = null

  // Orbhoarder is about to replace files in this PoB folder (update, helper files): stop a
  // sync running from it, so Windows doesn't keep its exe locked and no run mixes old and
  // new files. The job fails with a "try again" message.
  stopFor (pobDir: string | undefined) {
    const cur = this.current
    if (!cur || !pobDir || path.resolve(cur.pobDir).toLowerCase() !== path.resolve(pobDir).toLowerCase()) return
    cur.replacing = true
    cur.proc.kill()
  }

  private stopDevice () {
    if (this.device?.timer) clearTimeout(this.device.timer)
    this.device = null
  }

  // ---- SyncServer.lua process --------------------------------------------
  // Runs the commands one after another in one SyncServer process and returns the replies
  private async run (commands: Array<Record<string, unknown>>, onProgress?: (text: string) => void): Promise<any[]> {
    const pobDir = this.pobDir()
    if (!pobDir && this.impact.isPoe2()) {
      throw new Error('Build sharing in PoE2 needs Path of Building (PoE2): Settings → Path of Building → Path of Building (PoE2) → Open (downloads it once).')
    }
    if (!pobDir) {
      throw new Error(this.impact.installStatus() ?? 'No Path of Building folder (Settings → Path of Building).')
    }
    const srcDir = path.join(pobDir, 'src')
    const exe = path.join(pobDir, 'runtime', 'PoBHeadless.exe')
    if (!fs.existsSync(path.join(srcDir, 'SyncServer.lua'))) {
      throw new Error(`This Path of Building has no build sync for Orbhoarder yet (${path.join(srcDir, 'SyncServer.lua')} missing). Update it, or clear the PoB folder setting to use the bundled one.`)
    }
    // For testing on Linux: APT_POB_LAUNCHER="wine" runs the exe through Wine
    const launcher = process.env.APT_POB_LAUNCHER
    const args = ['SyncServer.lua', '--documents', app.getPath('documents')]
    // Deathloom fork (PoE2 wave 5): inside PoB-PoE2, with PoE2's own BuildSync.json
    if (this.impact.isPoe2()) {
      this.preparePoe2SyncFile()
      args.push('--user', pob2UserDir() + path.sep)
    }
    // Discord sign-in: every sign-in and GitHub call of the sync goes to the login service
    if (process.env.APT_POB_SYNC_TEST_BASE) args.push('--test-base', process.env.APT_POB_SYNC_TEST_BASE)
    else {
      // Deathloom fork: builds only sync privately (encrypted on this PC). The GitHub sign-in and
      // the GitHub-backed sync were switched off on 13 Dec 2026, so there is no other way.
      await this.privateSharing.checkService()
      const off = this.privateSharing.offReason()
      if (off) throw new Error(off)
      const priv = await this.privateSharing.syncArgs()
      if (priv.length === 0) throw new Error('Build sharing is not available right now')
      this.startPrivateOnce()
      args.push(...priv)
    }
    const cmd = launcher ?? exe
    const proc = spawn(cmd, launcher ? [exe, ...args] : args, { cwd: srcDir, windowsHide: true })
    const current = { proc, pobDir, replacing: false }
    this.current = current
    // review 12 Dec 2026: like the impact helper, below the game's priority
    if (proc.pid) { try { os.setPriority(proc.pid, os.constants.priority.PRIORITY_BELOW_NORMAL) } catch {} }

    return await new Promise<any[]>((resolve, reject) => {
      const replies: any[] = []
      const stderrTail: string[] = []
      let buf = ''
      let next = 0
      let timer: NodeJS.Timeout | null = null
      let done = false
      let c: Record<string, unknown> = {}
      const finish = (err?: Error) => {
        if (done) return
        done = true
        if (timer) clearTimeout(timer)
        if (this.current === current) this.current = null
        if (current.replacing) err = new Error('Path of Building is being updated. Try again in a minute.')
        if (err) {
          proc.kill()
          reject(err)
        } else {
          proc.stdin.end(JSON.stringify({ id: next + 1, cmd: 'quit' }) + '\n')
          resolve(replies)
        }
      }
      const arm = (ms: number, what: string) => {
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => { finish(new Error(`Path of Building sync did not answer '${what}' in time`)) }, ms)
      }
      const sendNext = () => {
        if (next >= commands.length) {
          finish()
          return
        }
        c = commands[next++]
        const long = ['pull', 'push', 'syncNow', 'board'].includes(String(c.cmd))
        arm(long ? LONG_TIMEOUT : SHORT_TIMEOUT, String(c.cmd))
        proc.stdin.write(JSON.stringify({ id: next, ...c }) + '\n')
      }
      arm(START_TIMEOUT, 'start')
      proc.on('error', (err) => {
        finish(new Error(`Can't start Path of Building's sync (${err.message}). Check that runtime\\PoBHeadless.exe exists.`))
      })
      proc.on('exit', (code) => {
        const detail = stderrTail.slice(-3).join(' | ')
        finish(new Error(`Path of Building sync stopped (code ${String(code)})${detail ? ': ' + detail : ''}`))
      })
      proc.stderr.setEncoding('utf8')
      proc.stderr.on('data', (chunk: string) => {
        for (const line of chunk.split(/\r?\n/)) {
          if (line.trim()) {
            stderrTail.push(line.trim())
            if (stderrTail.length > 20) stderrTail.shift()
          }
        }
      })
      proc.stdout.setEncoding('utf8')
      proc.stdout.on('data', (chunk: string) => {
        buf += chunk
        let nl: number
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).replace(/\r$/, '')
          buf = buf.slice(nl + 1)
          if (!line.startsWith(REPLY_PREFIX)) continue
          let reply: any
          try {
            reply = JSON.parse(line.slice(REPLY_PREFIX.length))
          } catch {
            continue
          }
          if (reply.event === 'progress') {
            onProgress?.(String(reply.text))
          } else if (reply.id === 0 && reply.ready) {
            sendNext()
          } else if (reply.id === next) {
            if (!reply.ok) {
              const msg = String(reply.error ?? 'Unknown error')
              if (isCodeError(msg) && c.cmd !== 'report') this.onCodeError(msg)
              finish(new Error(msg))
              return
            }
            replies.push(reply)
            sendNext()
          }
        }
      })
    })
  }
}
