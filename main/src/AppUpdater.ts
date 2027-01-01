import { app, Notification, powerMonitor } from 'electron'
import * as fs from 'fs'
import * as path from 'path'
import { execFile } from 'child_process'
import { autoUpdater } from 'electron-updater'
import type { ServerEvents } from './server'
import type { UpdateInfo } from '../../ipc/types'
import type { Logger } from './RemoteLogger'
import { UPDATE_PUBLIC_KEY, fileSha512, signatureUrl, verifyUpdate } from './update-signature'
import { previousVersion, isHeld, type ReleaseLite } from '../../ipc/update-rollback'

export class AppUpdater {
  private _checkedAtStartup = false
  private _info: UpdateInfo = { state: 'initial' }
  // Deathloom fork: install with a visible progress window and start the app again
  private _installing = false
  private _notifiedVersion = ''
  onChange: (info: UpdateInfo) => void = () => {}
  private _idleTimer: NodeJS.Timeout | undefined

  public readonly noAutoUpdatesReason:
    Extract<UpdateInfo, { state: 'update-available' }>['noDownloadReason'] = null

  get info () { return this._info }
  set info (info: UpdateInfo) {
    this._info = info
    this.server.sendEventTo('broadcast', {
      name: 'MAIN->CLIENT::updater-state',
      payload: info
    })
    this.onChange(info)
  }

  // Deathloom fork: install silently and start Orbhoarder again afterwards. The
  // installer is the assisted (oneClick: false) kind, so a non-silent run shows the
  // whole wizard and waits for Next; /S skips the pages and --force-run relaunches.
  // Deathloom fork: main remembers which windows to open again after the restart
  beforeInstall: () => void = () => {}

  installNow = () => {
    if (this._info.state !== 'update-downloaded' || this._installing) return
    this._installing = true
    try { this.beforeInstall() } catch {}
    this.notify('Updating Orbhoarder', `Installing version ${this._info.version}. Orbhoarder starts again by itself in a few seconds.`)
    autoUpdater.quitAndInstall(true, true)
  }

  // Deathloom fork: install a downloaded update by itself as soon as no Path of
  // Exile (1 or 2) process is running. Checks once a minute; only lists processes.
  private installWhenGameClosed () {
    if (process.platform !== 'win32' || this._idleTimer) return
    const tick = async () => {
      if (this._info.state !== 'update-downloaded' || this._installing) {
        clearInterval(this._idleTimer)
        this._idleTimer = undefined
        return
      }
      if (await isGameRunning() === false) {
        clearInterval(this._idleTimer)
        this._idleTimer = undefined
        setTimeout(this.installNow, 3000)
      }
    }
    this._idleTimer = setInterval(() => { void tick() }, 60 * 1000)
    void tick()
  }

  private notify (title: string, body: string, onClick?: () => void) {
    if (!Notification.isSupported()) return
    const n = new Notification({ title, body })
    if (onClick) n.on('click', onClick)
    n.show()
  }

  constructor (
    private server: ServerEvents,
    private logger?: Logger
  ) {
    // Deathloom fork: updater messages go to the app log (problem reports include it)
    if (logger) {
      autoUpdater.logger = {
        info: (m?: unknown) => { logger.write(`info [updater] ${String(m)}`) },
        warn: (m?: unknown) => { logger.write(`warn [updater] ${String(m)}`) },
        error: (m?: unknown) => { logger.write(`error [updater] ${String(m)}`) }
      }
    }
    // Deathloom fork: upstream checked every 16 h, so a release made while the PC sat
    // idle wasn't found until the app restarted. Check every 30 min and when the
    // PC wakes up or is unlocked (one request to GitHub Releases each time).
    setInterval(this.check, 30 * 60 * 1000)
    powerMonitor.on('resume', this.checkSoon)
    powerMonitor.on('unlock-screen', this.checkSoon)

    this.server.onEventAnyClient('CLIENT->MAIN::user-action', ({ action }) => {
      if (action === 'check-for-update') {
        this.check()
      } else if (action === 'update-and-restart') {
        this.installNow()
      } else if (action === 'roll-back') {
        void this.rollBack()
      }
    })

    // Deathloom fork (hardening 13 Dec 2026): before installing, the downloaded installer must
    // carry Gerhard's Ed25519 signature (update-signature.ts). electron-updater calls
    // verifySignature after every download and refuses the update when it returns a reason.
    if (process.platform === 'win32') {
      (autoUpdater as unknown as { verifySignature: (file: string) => Promise<string | null> })
        .verifySignature = async (file) => await this.checkOwnSignature(file)
    }

    // https://www.electron.build/configuration/nsis.html#portable
    autoUpdater.autoDownload = !process.env.PORTABLE_EXECUTABLE_DIR

    if (!autoUpdater.autoDownload || process.platform === 'darwin') {
      this.noAutoUpdatesReason = 'not-supported'
    } else if (process.argv.includes('--no-updates')) {
      autoUpdater.autoDownload = false
      this.noAutoUpdatesReason = 'disabled-by-flag'
    }

    // Deathloom fork (1 Jan 2027, #45): after going back a version, that version isn't
    // downloaded again; a newer one is. autoDownload stays off while a hold is set.
    this._autoDownload = autoUpdater.autoDownload
    this._held = this.readHold()
    if (this._held) autoUpdater.autoDownload = false

    // Deathloom fork: upstream installs silently on quit and doesn't start the app
    // again. We install on quit ourselves, with progress, then relaunch.
    autoUpdater.autoInstallOnAppQuit = false
    if (process.platform === 'win32' && app.isPackaged) {
      // needed for Windows notifications to show under the app's name
      app.setAppUserModelId('com.deathloom.loot-goblin')
    }
    app.on('before-quit', (e) => {
      if (this._info.state === 'update-downloaded' && !this._installing) {
        e.preventDefault()
        this.installNow()
      }
    })

    autoUpdater.on('checking-for-update', () => {
      // Deathloom fork: keep "ready to install" / "downloading" on screen while
      // checking again (the check ends in the same state or a newer version)
      if (this._info.state === 'update-downloaded' || this._info.state === 'update-available') return
      this.info = { state: 'checking-for-update' }
    })
    autoUpdater.on('update-available', (info: { version: string }) => {
      if (this._rollback !== info.version && isHeld(info.version, this._held)) {
        this.logger?.write(`info [updater] ${info.version} skipped: you went back from it`)
        this.info = { state: 'update-not-available', checkedAt: Date.now() }
        return
      }
      if (this._held && this._rollback !== info.version) {
        // a newer version than the one gone back from: updates as usual again
        this.writeHold(null)
        autoUpdater.autoDownload = this._autoDownload
        if (this._autoDownload && this.noAutoUpdatesReason == null) void autoUpdater.downloadUpdate().catch(() => {})
      }
      this.downloadingVersion = info.version
      this.info = { state: 'update-available', version: info.version, noDownloadReason: this.noAutoUpdatesReason }
      if (this.noAutoUpdatesReason == null && this._notifiedVersion !== info.version) {
        this.notify('Orbhoarder update', `Downloading version ${info.version} in the background…`)
      }
    })
    autoUpdater.on('update-not-available', () => {
      this.info = { state: 'update-not-available', checkedAt: Date.now() }
    })
    autoUpdater.on('error', () => {
      this.info = { state: 'error', checkedAt: Date.now() }
      if (this._rollback) { this.writeHold(null); this.endRollback(); this.reply({ ok: false, reason: 'failed' }) }
    })
    autoUpdater.on('update-downloaded', (info: { version: string }) => {
      this.info = { state: 'update-downloaded', version: info.version }
      if (this._rollback) this.endRollback()
      if (this._notifiedVersion !== info.version) {
        this._notifiedVersion = info.version
        this.notify(`Orbhoarder ${info.version} is ready`,
          'It installs by itself while Path of Exile is closed. Click here to update now.',
          this.installNow)
      }
      this.installWhenGameClosed()
    })
    // on('download-progress') https://github.com/electron-userland/electron-builder/issues/2521
  }

  // Deathloom fork (1 Jan 2027, idea #45): testers can go back one version. The older
  // release's own beta.yml is read from its GitHub release (generic feed), downgrade is
  // allowed for that one check, and the download goes through the same signature check.
  private _autoDownload = true
  private _held: string | null = null
  private _rollback: string | null = null
  private holdFile () { return path.join(app.getPath('userData'), 'apt-data', 'update-hold.json') }
  private readHold (): string | null {
    try {
      const v = JSON.parse(fs.readFileSync(this.holdFile(), 'utf8'))?.held
      return typeof v === 'string' && /^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(v) ? v : null
    } catch { return null }
  }
  private writeHold (v: string | null) {
    this._held = v
    try {
      if (v) {
        fs.mkdirSync(path.dirname(this.holdFile()), { recursive: true })
        fs.writeFileSync(this.holdFile(), JSON.stringify({ held: v }))
      } else fs.rmSync(this.holdFile(), { force: true })
    } catch {}
  }
  private reply (payload: { ok: true, version: string } | { ok: false, reason: 'not-testing' | 'not-supported' | 'none' | 'failed' }) {
    this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::rollback', payload })
  }
  private async rollBack () {
    if (this._rollback) return
    if (this._channel !== 'testing') { this.reply({ ok: false, reason: 'not-testing' }); return }
    if (process.platform !== 'win32' || !app.isPackaged || this.noAutoUpdatesReason != null) { this.reply({ ok: false, reason: 'not-supported' }); return }
    try {
      const res = await fetch('https://api.github.com/repos/Deathloom/awakened-poe-trade/releases?per_page=30',
        { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30_000) })
      if (!res.ok) { this.reply({ ok: false, reason: 'failed' }); return }
      const prev = previousVersion(app.getVersion(), await res.json() as ReleaseLite[], true)
      if (!prev) { this.reply({ ok: false, reason: 'none' }); return }
      this._rollback = prev
      this.writeHold(app.getVersion())
      autoUpdater.autoDownload = true
      autoUpdater.allowDowngrade = true
      autoUpdater.allowPrerelease = true
      autoUpdater.setFeedURL({ provider: 'generic', url: `https://github.com/Deathloom/awakened-poe-trade/releases/download/v${prev}`, channel: 'beta' })
      this.logger?.write(`info [updater] going back from ${app.getVersion()} to ${prev}`)
      this.reply({ ok: true, version: prev })
      await this.check()
    } catch (e) {
      this.logger?.write(`warn [updater] going back failed: ${(e as Error)?.message ?? String(e)}`)
      this.writeHold(null)
      this.endRollback()
      this.reply({ ok: false, reason: 'failed' })
    }
  }
  // back to the usual GitHub feed; the hold keeps the version gone back from away
  private endRollback () {
    this._rollback = null
    autoUpdater.setFeedURL({ provider: 'github', owner: 'Deathloom', repo: 'awakened-poe-trade' })
    const ch = this._channel
    this._channel = null
    this.setChannel(ch ?? undefined)
    autoUpdater.autoDownload = this._held ? false : this._autoDownload
  }

  // the version being downloaded (the signature names it)
  private downloadingVersion: string | null = null

  // null = signed by Gerhard's key (or no key set up yet); otherwise why it's refused
  private async checkOwnSignature (file: string): Promise<string | null> {
    if (!UPDATE_PUBLIC_KEY) return null
    const version = this.downloadingVersion
    if (!version) return 'unknown version'
    try {
      const res = await fetch(signatureUrl(version), { signal: AbortSignal.timeout(30_000) })
      if (!res.ok) return `no signature (${res.status})`
      const sig = (await res.text()).slice(0, 200)
      const sha = await fileSha512(file)
      if (verifyUpdate(UPDATE_PUBLIC_KEY, version, sha, sig)) {
        this.logger?.write(`info [updater] ${version}: signature checked`)
        return null
      }
      return 'signature does not match'
    } catch (e) {
      return `signature check failed (${(e as Error).message})`
    }
  }

  // Deathloom fork: update channel (Settings → Path of Building → Updates).
  // stable: published releases only. testing: test releases (x.y.z-beta.N,
  // GitHub pre-releases) too; stable releases still reach testing (they carry
  // beta.yml as well) and win once they're newer. Never goes back a version.
  private _channel: 'stable' | 'testing' | null = null
  // Not set yet: a test version (installed by hand from GitHub) stays on testing.
  setChannel (ch: 'stable' | 'testing' | undefined) {
    const next = ch ?? (/-beta\.\d+$/.test(app.getVersion()) ? 'testing' : 'stable')
    if (next === this._channel) return
    const first = this._channel == null
    this._channel = next
    if (next === 'testing') {
      autoUpdater.channel = 'beta'
      autoUpdater.allowPrerelease = true
    } else {
      autoUpdater.channel = 'latest'
      autoUpdater.allowPrerelease = false
    }
    autoUpdater.allowDowngrade = false
    this.logger?.write(`info [updater] update channel: ${next}`)
    if (!first) this.checkSoon()
  }

  checkAtStartup () {
    if (!this._checkedAtStartup) {
      this._checkedAtStartup = true
      this.check()
    }
  }

  private _lastCheck = 0
  // after wake-up the network needs a moment; at most one extra check per 5 min
  private checkSoon = () => {
    setTimeout(() => {
      if (Date.now() - this._lastCheck < 5 * 60 * 1000) return
      void this.check()
    }, 20 * 1000)
  }

  // Deathloom fork: a check whose request never answers kept "Checking for
  // updates" on screen for good (and every later check waited on the same
  // request). After 90 s it counts as failed and the next check starts afresh.
  private _checkTimer: NodeJS.Timeout | undefined
  private _checkSeq = 0
  private check = async () => {
    this._lastCheck = Date.now()
    // a check that's stuck: start afresh instead of waiting on the same request
    if (this._info.state === 'checking-for-update' || this._info.state === 'error') {
      ;(autoUpdater as unknown as { checkForUpdatesPromise: unknown }).checkForUpdatesPromise = null
    }
    const seq = ++this._checkSeq
    clearTimeout(this._checkTimer)
    this._checkTimer = setTimeout(() => {
      if (seq !== this._checkSeq || this._info.state !== 'checking-for-update') return
      this.logger?.write('warn [updater] Update check got no answer in 60 s; giving up on it')
      ;(autoUpdater as unknown as { checkForUpdatesPromise: unknown }).checkForUpdatesPromise = null
      this.info = { state: 'error', checkedAt: Date.now() }
    }, 60 * 1000)
    try {
      const res = await autoUpdater.checkForUpdates()
      // not packaged (dev): no events at all
      if (res == null && this._info.state === 'checking-for-update') this.info = { state: 'update-not-available', checkedAt: Date.now() }
      // answered, but no event moved the state on: count it as up to date
      if (res != null && seq === this._checkSeq && this._info.state === 'checking-for-update') {
        this.logger?.write('warn [updater] Check answered without a result event')
        this.info = { state: 'update-not-available', checkedAt: Date.now() }
      }
    } catch (err) {
      // usually handled by the 'error' event; make sure the screen moves on
      this.logger?.write(`warn [updater] Check failed: ${(err as Error)?.message ?? String(err)}`)
      if (seq === this._checkSeq && this._info.state === 'checking-for-update') this.info = { state: 'error', checkedAt: Date.now() }
    } finally {
      // only the newest check owns the timer (an older one finishing mustn't clear it)
      if (seq === this._checkSeq) clearTimeout(this._checkTimer)
    }
  }
}

// Deathloom fork: true if any PathOfExile* process runs (PoE1 or PoE2, Steam or
// standalone). null when it can't tell; callers treat that as "running".
function isGameRunning (): Promise<boolean | null> {
  return new Promise((resolve) => {
    execFile('tasklist', ['/FI', 'IMAGENAME eq PathOfExile*', '/FO', 'CSV', '/NH'],
      { timeout: 8000, windowsHide: true },
      (err, stdout) => {
        if (err) { resolve(null); return }
        resolve(/pathofexile/i.test(stdout))
      })
  })
}
