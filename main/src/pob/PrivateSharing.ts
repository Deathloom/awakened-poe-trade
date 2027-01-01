// Deathloom fork: private build sharing in the app (IPC 'pob-private').
//
// With Discord sign-in and a login service that has private sharing set up, Path of Building's
// sync goes through the local gateway (private-gateway.ts): builds are encrypted on this PC,
// and a friend sees them only after the player approves the friend's access request. Neither
// the login service nor whoever runs it can read them, and it keeps no Discord ID or name.
import * as fs from 'fs'
import * as path from 'path'
import type { PrivateSharingState } from '../../../ipc/types'
import type { ServerEvents } from '../server'
import type { Logger } from '../RemoteLogger'
import { PrivateVault, PrivateGateway, VaultError } from './private-gateway'
import { privateKeyStore } from './private-key-store'
import { keyCheck } from './vault-crypto'
import { DISCORD_LOGIN_URL, discordLoginAvailable, privateSyncArgs, pobSupportsPrivate } from './discord-login'
import { checkSettingsText } from '../../../ipc/settings-sync'

type Req = { op: string, code?: string, shareCode?: string, name?: string, message?: string, id?: string, account?: string }

export interface SyncHooks {
  login: () => 'github' | 'discord'
  pobDir: () => string | undefined
  player: () => string
  root: () => string
  // run something through PoB's sync so its (refreshed) sign-in passes the gateway
  touch: () => Promise<void>
}

export class PrivateSharing {
  readonly vault = new PrivateVault(DISCORD_LOGIN_URL, privateKeyStore())
  private gateway: PrivateGateway
  private serviceReady: boolean | null = null
  private checkedAt = 0
  private pobOk = new Map<string, boolean>()
  private incomingFull = new Map<string, any>()
  private state: PrivateSharingState = { on: false, incoming: [], approved: [], friends: [], outgoing: 0 }

  constructor (private server: ServerEvents, private logger: Logger, private hooks: SyncHooks) {
    this.gateway = new PrivateGateway(this.vault, { player: hooks.player, root: hooks.root, loginBase: DISCORD_LOGIN_URL, onDiscordName: (n) => { if (n !== this.state.discordName) this.publish({ discordName: n }) } })
    this.server.onEventAnyClient('CLIENT->MAIN::pob-private', (req) => { void this.handle(req as Req) })
    void this.checkService()
  }

  // Does the login service have private sharing? (asked at most every 10 minutes, or every
  // minute while it can't be reached: builds only sync through it)
  async checkService (): Promise<boolean> {
    if (!discordLoginAvailable()) return false
    if (this.serviceReady !== null && Date.now() - this.checkedAt < (this.serviceReady ? 600_000 : 60_000)) return this.serviceReady
    try {
      const r = await fetch(DISCORD_LOGIN_URL.replace(/\/+$/, '') + '/v2/info', { signal: AbortSignal.timeout(10_000) })
      const j = r.ok ? await r.json() as { ready?: boolean } : null
      this.serviceReady = j?.ready === true
    } catch {
      this.serviceReady = this.serviceReady ?? false
    }
    this.checkedAt = Date.now()
    return this.serviceReady
  }

  private pobSupports (): boolean {
    const dir = this.hooks.pobDir()
    if (!dir) return false
    const file = path.join(dir, 'src', 'Modules', 'BuildSyncWorker.lua')
    let key = file
    try { key += ':' + String(fs.statSync(file).mtimeMs) } catch { return false }
    let ok = this.pobOk.get(key)
    if (ok === undefined) {
      try { ok = pobSupportsPrivate(fs.readFileSync(file, 'utf8')) } catch { ok = false }
      this.pobOk.set(key, ok)
    }
    return ok
  }

  // Private sharing is used for this sync run
  get on (): boolean {
    return this.hooks.login() === 'discord' && this.serviceReady === true && this.pobSupports()
  }

  // 22 Dec 2026: an automatic problem report to the login service (POST /v2/report).
  // Needs the build sync sign-in; the text is already scrubbed (ErrorReporter).
  async sendReport (r: { key: string, title: string, body: string, version: string }): Promise<{ sent: boolean, reason?: string }> {
    if (this.hooks.login() !== 'discord' || !discordLoginAvailable()) return { sent: false, reason: 'not signed in to build sync' }
    try {
      await this.ensureToken()
      await this.vault.call('POST', '/report', { json: r })
      return { sent: true }
    } catch (e) {
      return { sent: false, reason: (e as Error).message }
    }
  }

  // 30 Dec 2026 (milestones A2–A7): an opt-in #milestones post (POST /v2/milestone) or taking
  // them all down (DELETE /v2/milestones). Needs the Discord sign-in, not private sharing set up.
  async milestone (r: { op: 'post' | 'remove' | 'drop', key?: string, game?: string, league?: string, cls?: string, name?: string, role?: boolean, item?: string, band?: string }): Promise<{ ok: boolean, queued?: boolean, claim?: string, reason?: string }> {
    if (this.hooks.login() !== 'discord' || !discordLoginAvailable()) return { ok: false, reason: 'Sign in with Discord under Settings → Path of Building → Build sharing first' }
    try {
      await this.ensureToken()
      if (r.op === 'remove') {
        await this.vault.call('DELETE', '/milestones')
        return { ok: true }
      }
      if (r.op === 'drop') {
        const res = await this.vault.call('POST', '/drop', { json: { item: r.item, band: r.band, game: r.game, league: r.league, name: r.name } })
        const j = await res.json().catch(() => ({})) as { queued?: boolean }
        return { ok: true, queued: j.queued !== false }
      }
      const res = await this.vault.call('POST', '/milestone', { json: { key: r.key, game: r.game, league: r.league, cls: r.cls, name: r.name, role: r.role === true } })
      const j = await res.json().catch(() => ({})) as { queued?: boolean, claim?: string, reason?: string }
      return { ok: true, queued: j.queued !== false, claim: typeof j.claim === 'string' ? j.claim : undefined, reason: typeof j.reason === 'string' ? j.reason.slice(0, 120) : undefined }
    } catch (e) {
      return { ok: false, reason: (e as Error).message }
    }
  }

  // Why builds can't sync now (undefined = they can)
  // 1 Jan 2027 (idea H7): settings sync. Needs the Discord sign-in and build sharing's keys
  // (set up once under Build → Build sync), because the file is encrypted with them.
  async settings (r: { op: 'save' | 'load' | 'remove', contents?: string }): Promise<{ ok: boolean, reason?: string, contents?: string | null }> {
    if (this.hooks.login() !== 'discord' || !discordLoginAvailable()) return { ok: false, reason: 'Sign in with Discord under Build → Build sync first' }
    try {
      await this.ensureToken()
      if (await this.vault.keyState() !== 'ready') return { ok: false, reason: 'Set up build sharing once under Build → Build sync (it makes the keys your settings are encrypted with)' }
      if (r.op === 'save') {
        if (!checkSettingsText(r.contents ?? '')) return { ok: false, reason: 'These settings look wrong, so they were not saved' }
        await this.vault.saveSettings(Buffer.from(r.contents!, 'utf8'))
        return { ok: true }
      }
      if (r.op === 'remove') {
        await this.vault.removeSettings()
        return { ok: true }
      }
      const plain = await this.vault.loadSettings()
      if (!plain) return { ok: true, contents: null }
      const text = plain.toString('utf8')
      return checkSettingsText(text) ? { ok: true, contents: text } : { ok: false, reason: 'The saved settings could not be read' }
    } catch (e) {
      return { ok: false, reason: (e as Error).message }
    }
  }

  offReason (): string | undefined {
    if (this.hooks.login() !== 'discord') return 'Build sharing works with the Discord sign-in'
    if (!discordLoginAvailable()) return 'This Orbhoarder has no build sharing service set'
    if (this.serviceReady !== true) return 'Can\'t reach Orbhoarder\'s build sharing service right now. Try again in a few minutes.'
    if (!this.hooks.pobDir()) return 'Build sharing needs Path of Building (Settings → Path of Building)'
    if (!this.pobSupports()) return 'Update Path of Building to share builds: quit Orbhoarder from the tray and start it again (it updates Path of Building on start)'
    return undefined
  }

  // SyncServer.lua options for a run ([] = not private: the caller uses its usual ones)
  async syncArgs (): Promise<string[]> {
    if (!this.on) return []
    await this.gateway.start()
    return privateSyncArgs(this.gateway.base)
  }

  private publish (patch: Partial<PrivateSharingState>) {
    this.state = { ...this.state, ...patch }
    this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::pob-private-state', payload: this.state })
  }

  private async ensureToken () {
    if (!this.vault.hasFreshToken()) await this.hooks.touch()
    if (!this.vault.hasFreshToken()) throw new VaultError(401, 'Sign in to build sharing with Discord first')
  }

  async refresh () {
    await this.checkService()
    if (!this.on) {
      this.publish({ on: false, offReason: this.offReason(), keys: undefined, recoveryCode: undefined, error: undefined })
      return
    }
    await this.ensureToken()
    const keys = await this.vault.keyState()
    const me = await this.vault.me(true)
    const patch: Partial<PrivateSharingState> = {
      on: true,
      offReason: undefined,
      keys,
      account: me.account,
      shareCode: me.shareCode,
      keyCheck: me.publicKey ? keyCheck(me.publicKey) : undefined,
      recoveryCode: this.vault.recoveryCodeToShow() ?? undefined,
      usage: { bytes: me.usage.bytes, files: me.usage.files, maxBytes: me.limits.accountBytes, maxFiles: me.limits.files },
      incoming: [],
      approved: [],
      friends: [],
      outgoing: 0
    }
    if (keys === 'ready') {
      const r = await this.vault.requests()
      this.incomingFull = new Map(r.incoming.map(q => [q.id, q]))
      patch.incoming = r.incoming.map(q => ({ id: q.id, name: q.name, message: q.message, created: q.created, verified: q.verified, check: q.check }))
      patch.outgoing = r.outgoing
      patch.approved = await this.vault.approved()
      patch.friends = (await this.vault.friends()).map(f => ({ account: f.account, name: f.name }))
    }
    this.publish(patch)
  }

  private async handle (req: Req) {
    const busy: Record<string, string> = {
      setUp: 'Making your keys…', restore: 'Checking your recovery code…', request: 'Sending your request…',
      approve: 'Approving…', revoke: 'Taking access away and changing your key…', startOver: 'Starting over…', deleteAccount: 'Deleting…'
    }
    if (busy[req.op]) this.publish({ busy: busy[req.op], error: undefined })
    try {
      if (req.op !== 'state') await this.ensureToken()
      switch (req.op) {
        case 'setUp': await this.vault.setUp(); break
        case 'savedCode': this.vault.recoveryCodeSaved(); break
        case 'restore': await this.vault.restore(String(req.code ?? '')); break
        case 'request': await this.vault.requestAccess(String(req.shareCode ?? ''), String(req.name ?? ''), String(req.message ?? '')); break
        case 'approve': {
          const q = this.incomingFull.get(String(req.id))
          if (!q) throw new VaultError(404, 'That request is gone')
          await this.vault.approve(q, String(req.name ?? ''))
          break
        }
        case 'deny': await this.vault.deny(String(req.id)); break
        case 'revoke': await this.vault.revoke(String(req.account), (t) => { this.publish({ busy: t }) }); break
        case 'leave': await this.vault.leave(String(req.account)); break
        case 'newShareCode': await this.vault.newShareCode(); break
        case 'startOver': await this.vault.startOver(); break
        case 'deleteAccount': await this.vault.deleteAccount(); break
      }
      await this.refresh()
      this.publish({ busy: undefined, error: undefined })
      if (req.op !== 'state') this.logger.write(`info [private sharing] ${req.op} done`)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      // names, codes and account ids stay out of the log
      this.logger.write(`warn [private sharing] ${req.op} failed (${e instanceof VaultError ? e.status : 'error'})`)
      this.publish({ busy: undefined, error: msg })
    }
  }

  stop () { this.gateway.stop() }
}
