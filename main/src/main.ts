'use strict'

// Deathloom fork (22 Dec 2026): moves the old "Loot Goblin" folders before anything reads them
import { folderMoves } from './app-folders-start'
import { app, clipboard, net, Notification, session, shell } from 'electron'
import { denyWebviewPermissions, openWebLink } from './safe-open'
import { uIOhook } from 'uiohook-napi'
import os from 'node:os'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { startServer, eventPipe, server, otherDevicesConnected, fromOtherDevice, onClientConnected } from './server'
import { PriceAlerts } from './PriceAlerts'
import { HealthWatch } from './HealthWatch'
import { LootFilter } from './LootFilter'
import { NeverSinkTiers } from './NeverSinkTiers'
import { Logger } from './RemoteLogger'
import { LogFile } from './log-file'
import { GameWindow } from './windowing/GameWindow'
import { OverlayWindow } from './windowing/OverlayWindow'
import { GameSwitch } from './windowing/GameSwitch'
import { GameConfig } from './host-files/GameConfig'
import { Shortcuts } from './shortcuts/Shortcuts'
import { AppUpdater } from './AppUpdater'
import { AppTray } from './AppTray'
import { OverlayVisibility } from './windowing/OverlayVisibility'
import { HudWindow } from './windowing/HudWindow'
import { DesktopWindow } from './windowing/DesktopWindow'
import { OverlayController } from 'electron-overlay-window'
import { GameLogWatcher } from './host-files/GameLogWatcher'
import { HttpProxy } from './proxy'
import { WikiData } from './WikiData'
import { PobImpact } from './pob/PobImpact'
import { GggTrees } from './pob/GggTrees'
import { PobSync } from './pob/PobSync'
import { PobImport } from './pob/PobImport'
import { PobInstaller, shouldAutoInstall } from './pob/PobInstaller'
import { Pob2Lite, pob2Dir } from './pob/Pob2Lite'
import { pobFor, pobGame } from './pob/pob-target'
import { PobUniquePrices } from './pob/PobUniquePrices'
import type { IpcEventPayload } from '../../ipc/types'
import { ErrorReporter, issueUrl } from './ErrorReporter'
import { healthCheck, remoteInfo, setRemote, newKey, saveBackup, openBackup, saveDiagnostics, saveCsv } from './tools'
import { AtlasFiles } from './pob/AtlasFiles'
import { removeOldGroupFiles } from './pob/group-files-cleanup'
import { clearRemovedSiteSessions } from './windowing/trade-tab'
import { fixStaleShortcuts, shortcutFolders } from './stale-shortcuts'
import { BuildNotes } from './pob/BuildNotes'
import { isAllowedImportUrl, MAX_IMPORT_BYTES } from './pob/PobImport'
import { applyStartWithWindows } from './StartWithWindows'
import { updatedSince, afterUpdateText, AFTER_UPDATE_DELAY_MS } from './after-update'
import { asGame } from '../../ipc/game'
import { Problems } from './problems'
import { hotkeyHealth, ocrHealth, pob2Health } from './health-extra'
import { listSnapshots, readSnapshot, saveSnapshot } from './snapshots'
import { ModTierUpdater } from './ModTierUpdater'
import { ConquerorsData } from './ConquerorsData'
import { LearnData } from './LearnData'
import { dataRows, refreshAll } from './data-status'
import { scrubText } from './report-scrub'

if (!app.requestSingleInstanceLock()) {
  app.exit()
}

// Deathloom fork: starting Orbhoarder again (Start menu, desktop shortcut) while
// it's running opens its desktop window; --desktop opens it at start too
let openDesktopWindow: (() => void) | null = null
let desktopRequested = process.argv.includes('--desktop')
app.on('second-instance', () => {
  if (openDesktopWindow) openDesktopWindow()
  else desktopRequested = true
})

if (process.platform !== 'darwin') {
  app.disableHardwareAcceleration()
}
app.enableSandbox()

let tray: AppTray
// Deathloom fork (backlog #8): for the health check, once the overlay is up
let shortcutsRef: Shortcuts | undefined

app.on('ready', async () => {
  denyWebviewPermissions(session.defaultSession)
  tray = new AppTray(eventPipe)
  const logger = new Logger(eventPipe)
  // Deathloom fork (error log): errors, warnings and scan misreads also go to a
  // capped file (3 × 1 MB) in the app's folder; Settings → Tools shows where
  logger.file = new LogFile(path.join(app.getPath('userData'), 'logs'), { home: os.homedir() })
  if (folderMoves.userData !== 'none' || folderMoves.local !== 'none' || folderMoves.documents !== 'none') {
    logger.write(`info [Folders] Loot Goblin -> Orbhoarder: settings ${folderMoves.userData}, PoB copies ${folderMoves.local}, Documents ${folderMoves.documents} (${folderMoves.fixed} file(s) with paths updated)`)
  }
  logger.write(`info [app] Orbhoarder ${app.getVersion()} started (${os.type()} ${os.release()})`)
  // Deathloom fork (12 Dec 2026): Electron's helper processes (GPU, utility) crashing is logged
  app.on('child-process-gone', (_e, details) => {
    if (details.reason !== 'clean-exit') logger.write(`error [app] ${details.type} process stopped (${details.reason}, code ${details.exitCode})`)
  })
  // Deathloom fork (problem dot, 4 Dec 2026): what is wrong right now, for the dot on
  // the window's top bar and the overlay bar (errors, old prices, scans, PoB)
  const problems = new Problems((list) => {
    eventPipe.sendEventTo('broadcast', { name: 'MAIN->CLIENT::problems', payload: { list } })
  }, Date.now, (t) => scrubText(t, os.homedir()))
  logger.onLine = (m) => { problems.onLogLine(m) }
  onClientConnected((send) => { send({ name: 'MAIN->CLIENT::problems', payload: { list: problems.list() } }) })
  eventPipe.onEventAnyClient('CLIENT->MAIN::problems', ({ op }) => {
    if (op === 'seen') { problems.errorsSeen(); return }
    eventPipe.replyTo()({ name: 'MAIN->CLIENT::problems', payload: { list: problems.list() } })
  })
  // Deathloom fork (error log): lines a scan (map / waystone / essence) couldn't read
  eventPipe.onEventAnyClient('CLIENT->MAIN::scan-misread', (e) => {
    problems.onScanMisread(e.target, e.game, e.unrecognized.length, e.read.length)
    const cap = (lines: string[]) => lines.slice(0, 40).map(l => `    ${l.slice(0, 300)}`).join('\n')
    logger.write(`warn [scan] ${e.target} (${e.game}): ${e.unrecognized.length} of ${e.read.length} lines not recognized` +
      `\n  not recognized:\n${cap(e.unrecognized)}\n  read from the screen:\n${cap(e.read)}`)
  })
  const gameLogWatcher = new GameLogWatcher(eventPipe, logger)
  const gameConfig = new GameConfig(eventPipe, logger)
  const poeWindow = new GameWindow()
  const appUpdater = new AppUpdater(eventPipe, logger)
  // Deathloom fork (Q6): price alerts, checked on each shared poe.ninja download
  const priceAlerts = new PriceAlerts(eventPipe, logger, otherDevicesConnected, fromOtherDevice)
  onClientConnected((send) => { priceAlerts.sendStateTo(send) })
  // Deathloom fork (Q10): loot filter add-on next to his filter (this PC only)
  const lootFilter = new LootFilter(eventPipe, logger, fromOtherDevice)
  // Deathloom fork (NeverSink tiers): item value tiers from NeverSink's filter, refreshed daily
  const _neverSinkTiers = new NeverSinkTiers(eventPipe, logger)
  const _httpProxy = new HttpProxy(server, logger, (target, res) => { priceAlerts.onNinjaDownload(target, res.statusCode, res.body) },
    (target, res) => { problems.onNinja(target, res) })
  // Deathloom fork: wiki drop data refreshed once a day (falls back to the bundled copy)
  new WikiData(server, logger)
  // Deathloom fork: mod tier data follows game patches without a new release
  const modTierUpdater = new ModTierUpdater(logger)
  modTierUpdater.addRoutes(server)
  modTierUpdater.start()
  // Deathloom fork: PoE2 Conquerors helper data, refreshed daily (bundled copy as fallback)
  new ConquerorsData(server, logger)
  new LearnData(server, logger)
  const pobImpact = new PobImpact(eventPipe, logger)
  pobImpact.gameRunning = () => poeWindow.attachedTitle !== undefined
  // Deathloom fork (4 Dec 2026): GGG's tree data exports, kept up to date on this PC
  pobImpact.gggTrees = new GggTrees(eventPipe, logger)
  const healthWatch = new HealthWatch(eventPipe, logger)
  pobImpact.onHealth = (s) => { healthWatch.record(s) }
  tray.pobDir = () => pobImpact.pobDir()
  // Deathloom fork: tray "Restart to update" item
  tray.installUpdate = appUpdater.installNow
  appUpdater.onChange = (info) => {
    const ready = info.state === 'update-downloaded' ? info.version : null
    if (ready !== tray.updateReady) {
      tray.updateReady = ready
      tray.rebuildMenu()
    }
  }
  app.on('will-quit', () => { pobImpact.stop() })
  // Deathloom fork: update check even if the overlay page never connects (it normally
  // starts with the first settings from the page), so a broken release can still be replaced
  setTimeout(() => { appUpdater.checkAtStartup() }, 90_000)
  // Deathloom fork: build sync (sign in, Pull / Push) and PoB-code import from the overlay
  const pobSync = new PobSync(eventPipe, logger, pobImpact)
  app.on('will-quit', () => { pobSync.privateSharing.stop() })
  pobImpact.onPlayerFilesChanged = () => { pobSync.schedulePush() }
  // Deathloom fork: automatic problem reports (GitHub issues in the builds repo, via the sign-in)
  const errorReporter = new ErrorReporter(logger, pobSync, eventPipe)
  // 22 Dec 2026: automatic reports go to the login service with the build sync sign-in
  errorReporter.autoSender = {
    report: async (r) => await pobSync.privateSharing.sendReport({ key: r.key, title: r.title, body: r.body, version: app.getVersion() })
  }
  // Deathloom fork: atlas builds as files in the player folder (synced like builds)
  // eslint-disable-next-line no-new
  new AtlasFiles(eventPipe, logger, () => {
    const c = pobImpact.resolved()
    return c?.buildsDir ? { buildsDir: c.buildsDir, player: c.player ?? '' } : null
  }, () => { pobSync.schedulePush() })
  // 22 Dec 2026: the friends features went; your own old group files go too (once
  // per start, for the game whose builds folder is set), so the next Push removes them
  setTimeout(() => {
    // 23 Dec 2026: pins and shortcuts still pointing at the old Loot Goblin.exe (blank taskbar icon)
    if (process.platform === 'win32' && app.isPackaged) {
      try {
        const fixed = fixStaleShortcuts(shortcutFolders(app.getPath('appData'), app.getPath('desktop')), process.execPath, shell, 'com.deathloom.loot-goblin')
        if (fixed) logger.write(`info [Shortcuts] ${fixed} shortcut(s) pointed at Orbhoarder.exe (they named the old Loot Goblin.exe)`)
      } catch {}
    }
    // cut list 22 Dec 2026: the removed Trade site and poe.ninja tabs' sign-ins (23 Dec: also
    // when no builds folder is set; it used to wait for one)
    clearRemovedSiteSessions(app.getPath('userData')).then(n => {
      if (n) logger.write(`info [Cut list] cleared ${n} old site session(s) (Trade site, poe.ninja tabs)`)
    }).catch(() => {})
    const c = pobImpact.resolvedForGame()
    if (!c?.buildsDir || !c.player) return
    removeOldGroupFiles(c.buildsDir, c.player).then(n => {
      if (!n) return
      logger.write(`info [Friends removed] ${n} old group file(s) removed from your folder`)
      pobSync.schedulePush()
    }).catch(() => {})
  }, 30_000)
  // Deathloom fork: notes per build (in the player folder, synced like builds)
  // eslint-disable-next-line no-new
  new BuildNotes(eventPipe, logger, async () => await pobImpact.activeBuild(), () => { pobSync.schedulePush() })
  // privacy pass 13 Dec 2026: automatic problem reports only when the player turned them on
  errorReporter.enabled = () => pobImpact.resolved()?.errorReports === true
  // Deathloom fork: health check (Settings → Tools; also in the diagnostics .zip).
  // Backlog #8: plus hotkeys another program holds, screen reading and PoB-PoE2.
  const runHealthCheck = async () => {
    const base = await healthCheck({
      clientLog: () => gameLogWatcher.actualPath,
      gameConfig: () => gameConfig.actualPath,
      pobDir: () => pobImpact.pobDir(),
      pobStatus: () => pobInstaller.statusText(),
      signedIn: () => pobSync.signedIn,
      updater: () => appUpdater.info
    })
    const ocr = shortcutsRef ? await shortcutsRef.ocrReady().catch(() => false) : null
    const pobAt = base.findIndex(h => h.name === 'Path of Building')
    base.splice(pobAt < 0 ? base.length : pobAt + 1, 0, pob2Health(pob2.state))
    return [...base, hotkeyHealth(shortcutsRef?.hotkeyState() ?? null), ocrHealth(ocr)]
  }
  // 100 ideas #94: the health check once after an update, a notification if it finds a problem
  {
    const versionFile = path.join(app.getPath('userData'), 'last-version.txt')
    let lastSeen: string | null = null
    try { lastSeen = readFileSync(versionFile, 'utf8') } catch {}
    const version = app.getVersion()
    if (lastSeen?.trim() !== version) { try { writeFileSync(versionFile, version, 'utf8') } catch {} }
    if (updatedSince(lastSeen, version)) {
      setTimeout(() => {
        runHealthCheck().then((items) => {
          const text = afterUpdateText(version, items)
          logger.write(`info [after-update] ${text ?? `health check after the update from ${lastSeen?.trim() ?? '?'}: no problems`}`)
          if (text && Notification.isSupported()) new Notification({ title: 'Orbhoarder updated', body: text }).show()
        }).catch((err: Error) => { logger.write(`error [after-update] ${err.message}`) })
      }, AFTER_UPDATE_DELAY_MS)
    }
  }
  const snapshotDir = path.join(app.getPath('userData'), 'settings-before-update')
  // Deathloom fork: Settings → Tools
  eventPipe.onEventAnyClient('CLIENT->MAIN::tools', (req) => {
    const send = eventPipe.replyTo()
    const reply = (p: Omit<IpcEventPayload<'MAIN->CLIENT::tools'>, 'requestId'>) => {
      send({ name: 'MAIN->CLIENT::tools', payload: { requestId: req.requestId, ...p } })
    }
    void (async () => {
      switch (req.op) {
        case 'health': reply({
          health: await runHealthCheck()
        }); break
        case 'remote-info': reply({ remote: remoteInfo() }); break
        case 'remote-set': reply({ remote: setRemote(req.enabled === true) }); break
        case 'remote-newkey': reply({ remote: newKey() }); break
        // "Restart now" after turning phone access on/off (the server binds at start)
        case 'restart': reply({}); setTimeout(() => { app.relaunch(); app.quit() }, 300); break
        case 'backup-save': reply({ backup: await saveBackup(req.text ?? '') }); break
        case 'backup-open': reply({ backup: await openBackup() }); break
        case 'csv-save': reply({ backup: await saveCsv(req.text ?? '', req.name ?? '') }); break
        // Deathloom fork (error log): where the log file is, and open its folder
        // backlog #44: settings copy before each update (newest 3, app folder)
        case 'snapshot-save': {
          const res = await saveSnapshot(snapshotDir, req.version ?? '', req.text ?? '', Date.now())
          if (res.name) logger.write(`info [tools] settings copy saved before update ${req.version ?? ''}`)
          else if (!res.ok) logger.write(`warn [tools] settings copy before update not saved: ${res.error ?? ''}`)
          reply({ backup: { ok: res.ok, error: res.error } })
          break
        }
        case 'snapshot-list': reply({ snapshots: await listSnapshots(snapshotDir) }); break
        // 100 ideas #86 / #91 / #99: Troubleshooting → Data files and Errors this session
        case 'data-status': reply({ data: dataRows(), counts: logger.counts.list() }); break
        case 'data-refresh': {
          const started = await refreshAll()
          reply({ data: dataRows(), counts: logger.counts.list(), refreshed: started })
          break
        }
        case 'snapshot-open': reply({ backup: await readSnapshot(snapshotDir, req.text ?? '') }); break
        case 'log-info': reply({ logPath: logger.file?.file }); break
        case 'log-open': {
          const dir = logger.file?.dir
          if (dir) await fs.mkdir(dir, { recursive: true }).then(async () => await shell.openPath(dir))
          reply({ logPath: logger.file?.file })
          break
        }
        // Deathloom fork (N4): redacted .zip for bug reports
        case 'diagnostics-save': reply({
          backup: await saveDiagnostics({
            log: () => logger.history,
            logFile: () => logger.file?.readAll() ?? '',
            health: runHealthCheck
          })
        }); break
      }
    })().catch((err: Error) => { logger.write(`error [tools] ${req.op}: ${err.message}`) })
  })
  // Deathloom fork: Report a bug / Suggest a feature (desktop window)
  eventPipe.onEventAnyClient('CLIENT->MAIN::user-report', (req) => {
    const send = eventPipe.replyTo()
    if (req.viaBrowser) {
      openWebLink(issueUrl(req.kind, req.title, req.text), 'github.com')
      send({ name: 'MAIN->CLIENT::user-report', payload: { requestId: req.requestId, sent: false, opened: true } })
      return
    }
    void errorReporter.userReport(req).then(
      (res) => { send({ name: 'MAIN->CLIENT::user-report', payload: { requestId: req.requestId, ...res } }) },
      (err: Error) => { send({ name: 'MAIN->CLIENT::user-report', payload: { requestId: req.requestId, sent: false, reason: err.message } }) })
  })
  // Deathloom fork (30 Dec 2026): opt-in #milestones posts (Settings → Milestones and Discord)
  eventPipe.onEventAnyClient('CLIENT->MAIN::milestone', (req) => {
    const send = eventPipe.replyTo()
    void pobSync.privateSharing.milestone(req).then(
      (res) => { send({ name: 'MAIN->CLIENT::milestone', payload: { requestId: req.requestId, ...res } }) },
      (err: Error) => { send({ name: 'MAIN->CLIENT::milestone', payload: { requestId: req.requestId, ok: false, reason: err.message } }) })
  })
  // 1 Jan 2027 (idea H7): settings sync (off by default, Settings → General)
  eventPipe.onEventAnyClient('CLIENT->MAIN::settings-sync', (req) => {
    const send = eventPipe.replyTo()
    void pobSync.privateSharing.settings(req).then(
      (res) => { send({ name: 'MAIN->CLIENT::settings-sync', payload: { requestId: req.requestId, ...res } }) },
      (err: Error) => { send({ name: 'MAIN->CLIENT::settings-sync', payload: { requestId: req.requestId, ok: false, reason: err.message } }) })
  })
  pobImpact.onCodeError = (message, detail) => { errorReporter.capture('pob', message, detail, 'ImpactServer') }
  pobSync.onCodeError = (message) => { errorReporter.capture('pob', message, undefined, 'SyncServer') }
  // Deathloom fork: Orbhoarder's own PoB (downloaded on first run, then kept current)
  const pobInstaller = new PobInstaller(eventPipe, logger)
  // Deathloom fork (B3): PoB lite for PoE2
  const pob2 = new Pob2Lite(eventPipe, logger)
  tray.openPob2 = () => { notePob2Download(); void pob2.open() }
  // review 12 Dec 2026: the first open downloads PoB-PoE2 (~420 MB); say so instead
  // of the key seeming to do nothing for minutes
  const notePob2Download = () => {
    const s = pob2.state.state
    if (s !== 'missing' && s !== 'installing') return
    if (!Notification.isSupported()) return
    new Notification({
      title: 'Path of Building (PoE2)',
      body: s === 'missing'
        ? 'Downloading Path of Building (PoE2), about 420 MB. It opens by itself when it\'s ready.'
        : 'Path of Building (PoE2) is still downloading. It opens by itself when it\'s ready.'
    }).show()
  }
  // Deathloom fork (B4): poe.ninja prices for PoB's unique list (PoE1 PoB and PoB-PoE2)
  const pobPrices = new PobUniquePrices(
    (game) => game === 'poe2' ? pob2Dir() : pobImpact.pobDir(),
    (line) => logger.write(line))
  eventPipe.onEventAnyClient('CLIENT->MAIN::pob-unique-prices', ({ game, text }) => { pobPrices.write(game, text) })
  // Deathloom fork (PoE2 wave P4): the build tools in PoE2 run on PoB-PoE2
  pobImpact.pob2Prepare = async () => await pob2.prepareForBuildTools()
  pob2.convertBuildPlanner = async (files) => await pobImpact.buildPlanner(files)
  pob2.exportBuildPlanner = async (xml, name) => await pobImpact.buildPlannerExport(xml, name)
  // same check as "open-pob": only a build file inside the player folder
  pob2.resolveBuild = (rel) => {
    if (!rel.toLowerCase().endsWith('.xml')) return undefined
    try {
      const root = path.resolve(pobImpact.playerDir())
      const full = path.resolve(root, rel)
      return full.startsWith(root + path.sep) && existsSync(full) ? full : undefined
    } catch { return undefined }
  }
  pob2.beforeReplace = () => { pobSync.stopFor(pob2Dir()); if (pobImpact.isPoe2()) pobImpact.stop() }
  pob2.onReady = () => { if (pobImpact.isPoe2()) pobImpact.refreshDefaults() }
  pob2.onHelperInstalled = () => { if (pobImpact.isPoe2()) pobSync.configure(true) }
  let currentGame = asGame(undefined)
  pobImpact.installStatus = () => pobImpact.pobDir() ? null : pobInstaller.statusText()
  tray.pobStatus = () => pobImpact.pobDir() ? null : pobInstaller.statusText()
  pobInstaller.beforeReplace = () => { pobSync.stopFor(pobInstaller.state.dir); pobImpact.stop() }
  // Deathloom fork (problem dot): Path of Building can't be found / couldn't be set up
  // (PoE1: own folder or Orbhoarder's copy; PoE2: PoB-PoE2, downloaded on first use).
  // Also re-checks the expiry of scan and price problems.
  const checkPob = () => {
    const s = pobInstaller.state.state
    const busy = s === 'installing' || s === 'checking' || s === 'updating'
    const dir = pobImpact.pobDir()
    let p1: { level: 'error', text: string, fix?: string } | null = null
    if (!busy && !dir) p1 = { level: 'error', text: pobInstaller.statusText() ?? 'Path of Building isn\'t downloaded yet' }
    else if (!busy && dir && !existsSync(dir)) p1 = { level: 'error', text: 'Path of Building not found in its folder', fix: 'Settings → Path of Building: check the folder, or clear it to use Orbhoarder\'s own PoB.' }
    problems.set('pob', p1, 'poe1')
    const s2 = pob2.state
    problems.set('pob', s2.state === 'error'
      ? { level: 'error' as const, text: `Path of Building (PoE2) couldn't be set up: ${s2.error ?? 'unknown error'}`, fix: 'Open PoB-PoE2 again (Build tab) to retry.' }
      : null, 'poe2')
  }
  setTimeout(checkPob, 15_000)
  setInterval(checkPob, 30_000)
  pobInstaller.onChanged = () => {
    pobImpact.refreshPob()
    pobSync.configure(true)
  }
  let pobInstallStarted = false
  // Deathloom fork: downloads only from the build sites PobImport allows (also after
  // redirects), 15 s timeout, max 2 MB
  const pobImport = new PobImport(async (url) => {
    const res = await net.fetch(url, {
      headers: { 'User-Agent': `Orbhoarder/${app.getVersion()}` },
      signal: AbortSignal.timeout(15_000)
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    if (!isAllowedImportUrl(res.url || url)) throw new Error('the link redirected to another site')
    const len = Number(res.headers.get('content-length') ?? 0)
    if (len > MAX_IMPORT_BYTES) throw new Error('the build is too large')
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length > MAX_IMPORT_BYTES) throw new Error('the build is too large')
    return buf.toString('utf8')
  })
  eventPipe.onEventAnyClient('CLIENT->MAIN::pob-import', (req) => {
    const send = eventPipe.replyTo()
    const reply = (payload: Omit<Parameters<typeof send>[0] & { name: 'MAIN->CLIENT::pob-import' }, 'name'>['payload']) => {
      send({ name: 'MAIN->CLIENT::pob-import', payload })
    }
    void (async () => {
      try {
        // review 12 Dec 2026: PoE1 builds only; in PoE2 the player folder is PoB-PoE2's
        if (pobImpact.isPoe2()) {
          reply({ requestId: req.requestId, ok: false, error: 'In PoE2, import builds in Path of Building (PoE2): Build tab → Open Path of Building (PoE2) → Import/Export Build.' })
          return
        }
        const playerDir = pobImpact.playerDir()
        if (req.preview) {
          reply({ requestId: req.requestId, ok: true, preview: await pobImport.preview(req.input, playerDir) })
          return
        }
        const res = await pobImport.save(req.input, playerDir, req.name ?? '', req.folder ?? '', req.overwrite === true)
        if ('exists' in res) {
          reply({ requestId: req.requestId, ok: false, exists: true, error: `A build called "${res.exists}" already exists.` })
          return
        }
        logger.write(`info [PoB] imported build ${res.rel}`)
        if (req.setActive) {
          await pobImpact.setActiveBuild(res.rel)
        } else {
          pobSync.schedulePush()
        }
        reply({ requestId: req.requestId, ok: true, saved: res.rel })
      } catch (err) {
        reply({ requestId: req.requestId, ok: false, error: (err as Error).message })
      }
    })()
  })
  // Deathloom fork (2026-11-14): stash tracker removed (it needed the POESESSID login
  // cookie, not allowed for shared apps under GGG's rules). Delete what older versions saved.
  for (const f of ['stash-session.bin', 'stash-snapshot.json']) {
    fs.rm(path.join(app.getPath('userData'), 'apt-data', f), { force: true }).catch(() => {})
  }
  // Deathloom fork: Copy buttons (market search text). Only the clipboard; nothing is sent to the game.
  eventPipe.onEventAnyClient('CLIENT->MAIN::write-clipboard', ({ text }) => {
    // Deathloom fork: plain text only, capped (item text and searches are a few KB)
    if (typeof text !== 'string' || text.length > 100_000) return
    clipboard.writeText(text).catch(e => logger.write(`error [Clipboard] ${(e as Error).message}`))
  })

  setTimeout(
    async () => {
      const overlay = new OverlayWindow(eventPipe, logger, poeWindow)
      const gameSwitch = new GameSwitch(eventPipe, logger, poeWindow)
      gameSwitch.onMismatch = (m) => {
        const name = (g: string) => g === 'poe2' ? 'Path of Exile 2' : 'Path of Exile 1'
        problems.set('game', m
          ? { level: 'warn', text: `You're playing ${name(m.playing)}, but Settings → General → Game is set to ${name(m.pinned)}`, fix: 'Settings → General → Game: pick Automatic, or the game you play. Prices, trade and the build tools follow that setting.' }
          : null)
      }
      new OverlayVisibility(eventPipe, overlay, gameConfig)
      // Deathloom fork: panels that stay visible while playing
      const hud = new HudWindow(eventPipe, logger, poeWindow, overlay)
      // Deathloom fork: all panels in a normal window (second screen)
      const desktop = new DesktopWindow(logger)
      // optional second window (third screen), off by default
      const desktop2 = new DesktopWindow(logger, 2)
      let window2On = false
      let firstRunChecked = false
      tray.openDesktop = () => { desktop.open() }
      openDesktopWindow = () => { desktop.open() }
      if (desktopRequested) desktop.open()
      // Deathloom fork: Orbhoarder windows open before an update are opened again
      // after the restart (the file is written just before installing, read once)
      const reopenFile = path.join(app.getPath('userData'), 'apt-data', 'reopen-after-update.json')
      appUpdater.beforeInstall = () => {
        const open = { desktop: desktop.isOpen(), desktop2: desktop2.isOpen(), at: Date.now() }
        if (open.desktop || open.desktop2) writeFileSync(reopenFile, JSON.stringify(open))
      }
      let reopen2 = false
      try {
        const r = JSON.parse(readFileSync(reopenFile, 'utf8')) as { desktop?: boolean, desktop2?: boolean, at?: number }
        unlinkSync(reopenFile)
        if (typeof r.at === 'number' && Date.now() - r.at < 15 * 60 * 1000) {
          logger.write('info [update] opening the Orbhoarder windows that were open before the update')
          if (r.desktop) desktop.open({ focus: false })
          reopen2 = r.desktop2 === true
        }
      } catch {}
      // Trade site tab: open GGG trade pages from the overlay in the window
      eventPipe.onEventAnyClient('CLIENT->MAIN::user-action', (e) => {
        if (e.action === 'open-pob') {
          let file: string | undefined
          if (typeof e.build === 'string' && e.build.toLowerCase().endsWith('.xml')) {
            try {
              const root = path.resolve(pobImpact.playerDir())
              const full = path.resolve(root, e.build)
              if (full.startsWith(root + path.sep) && existsSync(full)) file = full
            } catch {}
          }
          // Deathloom fork: a PoE2 build (root <PathOfBuilding2>) must open in PoB-PoE2;
          // PoE1's PoB fails on it with "'PathOfBuilding' root element missing"
          const game = e.game ?? (pobImpact.isPoe2() ? 'poe2' : 'poe1')
          if (e.game) file = undefined // a build file is only checked for the game being played
          if (pobFor(game) === 'pob2') void pob2.openBuild(file)
          else void tray.openPob(file)
          return
        }
        if (e.action === 'open-window-view') {
          // 100 ideas #76: a sub-tab's "Open in window 2"
          if (e.window === 2 && window2On) {
            desktop2.openView(e.view, (view) => { eventPipe.sendEventTo('broadcast', { name: 'MAIN->CLIENT::desktop-view', payload: { view, window: 2 } }) }, true)
            return
          }
          shortcuts.openWindowView?.(e.view)
          return
        }
      })
      const shortcuts = await Shortcuts.create(logger, overlay, poeWindow, gameConfig, eventPipe)
      // 1 Jan 2027 (H9): controller keys, read by the overlay, only while the game is in front
      eventPipe.onEventAnyClient('CLIENT->MAIN::gamepad-action', ({ action }) => {
        if (action !== 'price-check' && action !== 'toggle-overlay' && action !== 'scan') return
        if (!poeWindow.isActive && action !== 'toggle-overlay') return
        shortcuts.runPadAction(action)
      })
      shortcutsRef = shortcuts
      shortcuts.hud = hud
      // Deathloom fork (W15): safety key / tray item, the game gets every click back
      const giveClicksBack = () => {
        overlay.assertGameActive()
        hud.giveClicksBack()
      }
      shortcuts.giveClicksBack = giveClicksBack
      // 12 Dec 2026: a key another program holds is an amber notice naming the key
      // (Settings marks that key too), not a red error in the log banner
      const takenNotice = (keys: string[]) => {
        problems.set('hotkeys', keys.length
          ? {
              level: 'warn',
              text: `Another program uses ${keys.join(', ')}, so ${keys.length === 1 ? 'that Orbhoarder hotkey does' : 'those Orbhoarder hotkeys do'} nothing.`,
              fix: 'Pick another key in Settings → Hotkeys or Turn tools on/off (the key is marked amber there), or change it in the other program.',
              keys
            }
          : null)
      }
      shortcuts.onHotkeysTaken = takenNotice
      takenNotice(shortcuts.hotkeyState().taken)
      tray.giveClicksBack = giveClicksBack
      // the Open Path of Building hotkey opens the PoB of the game you're playing
      // review 12 Dec 2026: it follows the game window you're on, so PoE2 never gets
      // PoE1's PoB from a stale setting; the first PoB-PoE2 download says so
      shortcuts.openPob = () => {
        const target = pobFor(pobGame(gameSwitch.playing, currentGame))
        if (target === 'pob2') { notePob2Download(); void pob2.open() } else void tray.openPob()
      }
      const broadcastView = (v: string) => {
        eventPipe.sendEventTo('broadcast', { name: 'MAIN->CLIENT::desktop-view', payload: { view: v } })
      }
      shortcuts.openWindowView = (view) => { desktop.openView(view, broadcastView) }
      // review 12 Dec 2026: the tray's Settings/League opens Settings → General (the league is there)
      tray.openSettings = () => { desktop.openView('settings/general', broadcastView, true) }
      gameLogWatcher.onLines = (lines, isHistory) => {
        hud.handleLogLines(lines)
        pobImpact.handleLogLines(lines, isHistory)
      }
      // Deathloom fork: find Client.txt next to the game once its window shows up
      poeWindow.onAttach(() => { void gameLogWatcher.findFromGameProcess() })
      // Deathloom fork: "Open the Orbhoarder window when the game starts"
      OverlayController.events.on('attach', () => { desktop.gameStarted(); desktop2.gameStarted(); gameLogWatcher.setGameOpen(true) })
      OverlayController.events.on('detach', () => { desktop.gameClosed(); desktop2.gameClosed(); gameLogWatcher.setGameOpen(false) })
      // Deathloom fork: first-run setup guide asks what was found
      eventPipe.onEventAnyClient('CLIENT->MAIN::pob-setup-probe', ({ requestId, accountName }) => {
        const send = eventPipe.replyTo()
        void (async () => {
          if (!gameLogWatcher.actualPath) await gameLogWatcher.findFromGameProcess().catch(() => {})
          const probe = await pobImpact.setupProbe(accountName)
          send({
            name: 'MAIN->CLIENT::pob-setup-probe',
            payload: { requestId, clientLog: gameLogWatcher.actualPath, ...probe }
          })
        })()
      })
      // Deathloom fork: the overlay's level recorder asks once at start for the lines
      // written while Orbhoarder was closed
      eventPipe.onEventAnyClient('CLIENT->MAIN::game-log-catchup', () => {
        const lines = gameLogWatcher.takeCatchUp()
        if (lines?.length) eventPipe.replyTo()({ name: 'MAIN->CLIENT::game-log-catchup', payload: { lines } })
      })
      eventPipe.onEventAnyClient('CLIENT->MAIN::read-game-log', ({ requestId }) => {
        const send = eventPipe.replyTo()
        gameLogWatcher.readHistory()
          .then((lines) => { send({ name: 'MAIN->CLIENT::read-game-log', payload: { requestId, ok: true, lines } }) })
          .catch((err: Error) => { send({ name: 'MAIN->CLIENT::read-game-log', payload: { requestId, ok: false, error: err.message } }) })
      })
      eventPipe.onEventAnyClient('CLIENT->MAIN::pob-copy-builds', ({ requestId, source }) => {
        const send = eventPipe.replyTo()
        void pobImpact.copyExistingBuilds(typeof source === 'string' && source ? source : undefined)
          .then((res) => {
            if (res.copied) pobSync.schedulePush()
            send({ name: 'MAIN->CLIENT::pob-copy-builds', payload: { requestId, ok: true, ...res } })
          })
          .catch((err: Error) => {
            send({ name: 'MAIN->CLIENT::pob-copy-builds', payload: { requestId, ok: false, error: err.message } })
          })
      })
      eventPipe.onEventAnyClient('CLIENT->MAIN::update-host-config', (cfg) => {
        overlay.updateOpts(cfg.overlayKey, gameSwitch.configure(cfg))
        shortcuts.updateActions(cfg.shortcuts, cfg.stashScroll, cfg.logKeys, cfg.restoreClipboard, cfg.language)
        // backlog #6: hold for the hotkey card (null = off)
        shortcuts.sheetKey = cfg.pob?.hotkeySheetKey || null
        // PoB's game first: the new log's existing lines pick that game's character
        pobImpact.setGame(asGame(cfg.game))
        gameLogWatcher.restart(cfg.clientLog ?? '', asGame(cfg.game))
        gameConfig.readConfig(cfg.gameConfig ?? '', asGame(cfg.game))
        lootFilter.game = asGame(cfg.game)
        currentGame = asGame(cfg.game)
        // UI review 13 Dec 2026: the tray tooltip names the game played
        tray.setGame(currentGame)
        appUpdater.setChannel(cfg.pob?.updateChannel)
        appUpdater.checkAtStartup()
        tray.overlayKey = cfg.overlayKey
        pobImpact.setGame(currentGame)
        pobImpact.configure(cfg.pob)
        pobSync.configure()
        // first settings of this run: get / update Orbhoarder's PoB (not when a PoB folder of your own is set)
        // review 12 Dec 2026: only once PoE1 is played (PoE2-only players never need it)
        if (!pobInstallStarted && currentGame === 'poe1' && shouldAutoInstall() && !pobImpact.usesOwnPob()) {
          pobInstallStarted = true
          setTimeout(() => { void pobInstaller.ensure() }, 3000)
        }
        hud.configure(cfg.pob?.hud, currentGame)
        shortcuts.panelOverlayOff = (panel) => (cfg.pob?.panels as Record<string, { overlay?: boolean } | undefined> | undefined)?.[panel]?.overlay === false
        applyStartWithWindows(cfg.pob?.startWithWindows !== false)
        desktop.configure(cfg.pob?.desktopAtStart === true)
        const w2 = cfg.pob?.window2
        desktop2.configure(w2?.enabled === true && w2.atStart === true)
        if (w2?.enabled !== true && window2On) desktop2.close()
        if ((w2?.enabled === true) !== window2On) {
          window2On = w2?.enabled === true
          tray.openDesktop2 = window2On ? () => { desktop2.open() } : null
          tray.rebuildMenu()
          // switched on in Settings (not at app start): show it straight away
          if (window2On && firstRunChecked) desktop2.open({ focus: false })
        }
        // second window was open before an update (and is still switched on)
        if (reopen2) {
          reopen2 = false
          if (window2On) desktop2.open({ focus: false })
        }
        // first run (setup guide not done yet): open the Orbhoarder window, which
        // shows the setup guide, so it can be done before playing
        if (!firstRunChecked) {
          firstRunChecked = true
          if (cfg.pob?.setupDone !== true) desktop.open()
        }
      })
      uIOhook.start()
      const port = await startServer(appUpdater, logger)
      // TODO: move up (currently crashes)
      logger.write(`info ${os.type()} ${os.release} / v${app.getVersion()}`)
      overlay.loadAppPage(port)
      hud.setPort(port)
      desktop.setPort(port)
      desktop2.setPort(port)
      tray.serverPort = port
    },
    // fixes(linux): window is black instead of transparent
    process.platform === 'linux' ? 1000 : 0
  )
})
