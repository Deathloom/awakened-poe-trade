// Deathloom fork (B3): PoB lite for PoE2 (see pob2-pin.ts). Downloads the pinned
// PathOfBuilding-PoE2 into %LOCALAPPDATA%\Orbhoarder\PathOfBuilding-PoE2 the first
// time it's opened (file by file from its manifest, hash-checked, like the PoE1
// PoB), checks for a pin change once per app start when it's there, and opens the
// window, optionally with a pasted build.

import { app, net, clipboard, dialog } from 'electron'
import { spawn } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import * as crypto from 'crypto'
import type { Pob2State } from '../../../ipc/types'
import type { ServerEvents } from '../server'
import type { Logger } from '../RemoteLogger'
import { syncPob, readLocalManifest, type FetchFn } from './PobDownload'
import { appLocalDir } from '../app-folders'
import { readBuildPlannerFiles, importedBuildName, importSummary, exportSummary, plannerFileName, MAX_PICKED_BYTES, MAX_PICKED_BUILD_BYTES, type BuildPlannerFile, type BuildPlannerReport, type BuildPlannerOutFile } from './build-planner'
import { POB2_PIN, POB2_RAW_BASE, POB2_EXE_NAMES, POB2_VERSION, POB2_HELPER_FILES, pob2HelperUrl, pob2BuildsDir, parsePob2Paste } from './pob2-pin'

export function pob2Dir (): string {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  return appLocalDir(local, 'PathOfBuilding-PoE2')
}

// Deathloom fork (PoE2 wave P4): PoB-PoE2's build folder (its Settings.xml can move it)
export function pob2BuildsFolder (): string {
  const documents = app.getPath('documents')
  let settings = ''
  try { settings = fs.readFileSync(path.join(documents, 'Path of Building (PoE2)', 'Settings.xml'), 'utf8') } catch {}
  return pob2BuildsDir(documents, settings, path.join)
}

// Deathloom fork (PoE2 wave 5): PoB-PoE2's user folder (Settings.xml; Orbhoarder's PoE2 BuildSync.json)
export function pob2UserDir (): string {
  return path.join(app.getPath('documents'), 'Path of Building (PoE2)')
}

function sha256 (data: Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex')
}

// Orbhoarder's headless server files are in the PoB-PoE2 folder, as pinned
export function pob2HelperReady (dir = pob2Dir()): boolean {
  return POB2_HELPER_FILES.every(f => {
    try { return sha256(fs.readFileSync(path.join(dir, ...f.path.split('/')))) === f.sha256 } catch { return false }
  })
}

function findExe (dir: string): string | undefined {
  return POB2_EXE_NAMES.map(name => path.join(dir, 'runtime', name)).find(file => fs.existsSync(file))
}

function installedAtPin (dir: string): boolean {
  try {
    const text = fs.readFileSync(path.join(dir, 'src', 'manifest.xml'), 'utf8')
    return text.includes(`branch="${POB2_PIN}"`) && !!findExe(dir)
  } catch { return false }
}

export class Pob2Lite {
  state: Pob2State
  private running: Promise<boolean> | null = null
  private checked = false
  // Deathloom fork (P4): stop the headless PoB-PoE2 before files are replaced; told when
  // PoB-PoE2 (with Orbhoarder's server files) became usable for the build tools
  beforeReplace: () => void = () => {}
  onReady: () => void = () => {}
  // new helper files written (e.g. a SyncServer.lua that makes Discord sign-in available)
  onHelperInstalled: () => void = () => {}
  // Deathloom fork (11 Dec 2026): Build Planner files -> PoB-PoE2 build XML (PoB-PoE2's
  // headless server, set by main.ts)
  convertBuildPlanner: (files: BuildPlannerFile[]) => Promise<{ xml: string, report: BuildPlannerReport }> =
    async () => { throw new Error('Not ready yet') }

  // Deathloom fork (12 Dec 2026): a PoB-PoE2 build -> Build Planner files (set by main.ts)
  exportBuildPlanner: (xml: string, name: string) => Promise<BuildPlannerOutFile[]> =
    async () => { throw new Error('Not ready yet') }

  // Deathloom fork (13 Dec 2026, Gerhard: the picker "is attempting to open a file instead
  // of save", and Settings is out of the way): a build from the build list (path relative
  // to the player folder) -> its full path, only when it is inside that folder (set by main.ts)
  resolveBuild: (rel: string) => string | undefined = () => undefined

  constructor (
    private server: ServerEvents,
    private logger: Logger
  ) {
    const dir = pob2Dir()
    const usable = !!readLocalManifest(dir) && !!findExe(dir)
    this.state = {
      state: usable ? 'ready' : 'missing',
      version: usable ? readLocalManifest(dir)?.version : undefined,
      pinned: POB2_VERSION,
      done: 0,
      total: 0
    }
    this.server.onEventAnyClient('CLIENT->MAIN::pob2', (e) => {
      if (e.op === 'open') void this.open()
      else if (e.op === 'import') void this.open(typeof e.text === 'string' ? e.text : '')
      else if (e.op === 'importFile') void this.importFile()
      else if (e.op === 'exportFile') void this.exportFile()
      else if (e.op === 'exportBuild') void this.exportBuild(typeof e.text === 'string' ? e.text : '')
      else if (e.op === 'repair') void this.ensure(true)
      else this.publish()
    })
  }

  private publish (patch: Partial<Pob2State> = {}) {
    this.state = { ...this.state, ...patch }
    this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::pob2-state', payload: this.state })
  }

  // download (first time) or move to the pinned release; true when PoB-PoE2 can start.
  // repair (22 Dec 2026, Settings → Check files): hash every file and fetch damaged or missing ones
  private ensure (repair = false): Promise<boolean> {
    if (this.running) return this.running
    this.running = this.run(repair).finally(() => { this.running = null })
    return this.running
  }

  private async run (repair = false): Promise<boolean> {
    const dir = pob2Dir()
    if (!repair && this.checked && findExe(dir)) return true
    if (!repair && installedAtPin(dir)) { this.checked = true; await this.ensureHelper(dir); return true }
    const fresh = !findExe(dir)
    this.publish({ state: fresh ? 'installing' : 'updating', error: undefined, message: repair && !fresh ? 'Checking every file…' : 'Getting the file list…', done: 0, total: 0 })
    try {
      await fs.promises.mkdir(dir, { recursive: true })
      const res = await syncPob(dir, {
        fetch: net.fetch as unknown as FetchFn,
        ref: POB2_PIN,
        rawBase: POB2_RAW_BASE,
        bundledCfg: false,
        full: fresh || repair,
        beforeReplace: () => { this.beforeReplace() },
        onProgress: (p) => {
          this.publish({
            done: p.done,
            total: p.total,
            message: p.phase === 'checking' ? 'Checking which files are needed…' : p.phase === 'finishing' ? 'Finishing…' : undefined
          })
        }
      })
      this.logger.write(`info [PoB PoE2] ${res.version}: ${res.downloaded} files (${Math.round(res.bytes / 1048576)} MB), ${res.removed} removed`)
      this.checked = true
      await this.ensureHelper(dir)
      this.publish({ state: 'ready', version: res.version, message: repair ? (res.downloaded ? `Files checked: ${res.downloaded} fixed.` : 'Files checked: all fine.') : undefined, error: undefined })
      return true
    } catch (err) {
      const msg = (err as Error).message
      this.logger.write(`error [PoB PoE2] ${msg}`)
      // an older copy still opens (PoB's updater may be open and lock its dlls)
      if (findExe(dir)) {
        this.checked = true
        this.publish({ state: 'ready', message: undefined, error: undefined })
        return true
      }
      this.publish({ state: 'error', error: msg, message: undefined })
      return false
    }
  }

  // Deathloom fork (P4): put Orbhoarder's headless server (ImpactServer.lua +
  // PoBHeadless.exe from the PoB fork, hash-checked) into the PoB-PoE2 folder. Failure
  // only costs the build tools in PoE2; the PoB-PoE2 window still opens.
  private async ensureHelper (dir: string) {
    if (pob2HelperReady(dir)) { this.onReady(); return }
    try {
      const fetched: Array<{ target: string, data: Buffer }> = []
      for (const f of POB2_HELPER_FILES) {
        const res = await net.fetch(pob2HelperUrl(f))
        if (!res.ok) throw new Error(`${f.path}: HTTP ${res.status}`)
        const data = Buffer.from(await res.arrayBuffer())
        if (data.length !== f.bytes || sha256(data) !== f.sha256) throw new Error(`${f.path}: download damaged (hash mismatch)`)
        fetched.push({ target: path.join(dir, ...f.path.split('/')), data })
      }
      this.beforeReplace()
      for (const f of fetched) {
        await fs.promises.mkdir(path.dirname(f.target), { recursive: true })
        await fs.promises.writeFile(f.target + '.lgdl', f.data)
        await fs.promises.rename(f.target + '.lgdl', f.target)
      }
      this.logger.write('info [PoB PoE2] build tools server installed')
      this.onReady()
      this.onHelperInstalled()
    } catch (err) {
      this.logger.write(`error [PoB PoE2] build tools server: ${(err as Error).message}`)
    }
  }

  // Deathloom fork (P4): get PoB-PoE2 ready for the build tools (Build tab, price check
  // impact) without opening its window; only when it was downloaded before (the first
  // ~420 MB download stays a click in Settings → Path of Building)
  async prepareForBuildTools (): Promise<boolean> {
    const dir = pob2Dir()
    if (!findExe(dir)) return false
    if (!await this.ensure()) return false
    if (!pob2HelperReady(dir)) await this.ensureHelper(dir)
    return pob2HelperReady(dir)
  }

  // Deathloom fork (11 Dec 2026): the player picks an in-game Build Planner file (.build, or
  // Mobalytics' .zip of them); it becomes "<PoB-PoE2 builds>\Imported\<name>.xml" (never
  // over an existing file) and opens in PoB-PoE2. The path comes from the dialog only.
  private importing = false
  async importFile () {
    if (this.importing) return
    this.importing = true
    try {
      const picked = await dialog.showOpenDialog({
        title: 'Open a Build Planner file (.build, or a Mobalytics .zip)',
        properties: ['openFile'],
        filters: [{ name: 'Build Planner files', extensions: ['build', 'zip', 'json'] }]
      })
      const file = picked.filePaths[0]
      if (picked.canceled || !file) return
      const stat = await fs.promises.stat(file)
      if (!stat.isFile() || stat.size > MAX_PICKED_BYTES) throw new Error('That file is too large.')
      const files = readBuildPlannerFiles(path.basename(file), await fs.promises.readFile(file))
      this.publish({ error: undefined, message: `Reading ${files.length} build file${files.length === 1 ? '' : 's'}…` })
      if (!await this.ensure()) throw new Error('Path of Building (PoE2) isn\'t ready: open it once from Settings → Path of Building.')
      const { xml, report } = await this.convertBuildPlanner(files)
      const folder = path.join(pob2BuildsFolder(), 'Imported')
      await fs.promises.mkdir(folder, { recursive: true })
      const name = importedBuildName(path.basename(file), files)
      let target = path.join(folder, name + '.xml')
      for (let n = 2; fs.existsSync(target) && n < 100; n++) target = path.join(folder, `${name} (${n}).xml`)
      await fs.promises.writeFile(target, xml, { encoding: 'utf8', flag: 'wx' })
      this.logger.write(`info [PoB PoE2] Build Planner import: ${report.loadouts.length} loadouts, ${report.missingGems.length} unknown gems`)
      const opened = await this.openBuildFile(target)
      this.publish({ error: undefined, message: importSummary(path.join('Imported', path.basename(target)), report, opened) })
    } catch (err) {
      this.publish({ error: `Couldn't import that file: ${(err as Error).message}`, message: undefined })
    } finally {
      this.importing = false
    }
  }

  // Deathloom fork (12 Dec 2026, Gerhard: "build a build planner file based on a POB build"):
  // the player picks a PoB-PoE2 build (.xml); PoB-PoE2's headless server makes one in-game
  // Build Planner file per loadout (else per passive tree), written to PoE2's own
  // "Documents\My Games\Path of Exile 2\BuildPlanner" folder, never over an existing file.
  private exporting = false
  // Settings button: the player picks any PoB-PoE2 build file
  async exportFile () {
    if (this.exporting) return
    const picked = await dialog.showOpenDialog({
      title: 'Pick a Path of Building (PoE2) build to turn into Build Planner files',
      buttonLabel: 'Make Build Planner files',
      defaultPath: pob2BuildsFolder(),
      properties: ['openFile'],
      filters: [{ name: 'Path of Building (PoE2) builds', extensions: ['xml'] }]
    })
    const file = picked.filePaths[0]
    if (picked.canceled || !file) return
    await this.exportFrom(file)
  }

  // Build panel button: the build picked there, no dialog
  async exportBuild (rel: string) {
    if (this.exporting) return
    const file = rel ? this.resolveBuild(rel) : undefined
    if (!file) {
      this.publish({ error: 'Couldn\'t make Build Planner files: pick a build first.', message: undefined })
      return
    }
    await this.exportFrom(file)
  }

  private async exportFrom (file: string) {
    if (this.exporting) return
    this.exporting = true
    try {
      const stat = await fs.promises.stat(file)
      if (!stat.isFile() || stat.size > MAX_PICKED_BUILD_BYTES) throw new Error('That file is too large for a build.')
      const xml = (await fs.promises.readFile(file, 'utf8')).replace(/^\uFEFF/, '')
      if (!/<PathOfBuilding2[\s>]/.test(xml.slice(0, 4096))) {
        throw new Error('That is not a Path of Building (PoE2) build. PoE1 builds can\'t go in PoE2\'s Build Planner.')
      }
      this.publish({ error: undefined, message: 'Making Build Planner files…' })
      if (!await this.ensure()) throw new Error('Path of Building (PoE2) isn\'t ready: open it once from Settings → Path of Building.')
      const files = await this.exportBuildPlanner(xml, path.basename(file).replace(/\.xml$/i, ''))
      const folder = path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2', 'BuildPlanner')
      await fs.promises.mkdir(folder, { recursive: true })
      const written: string[] = []
      for (const f of files) {
        const base = plannerFileName(f.fileName).replace(/\.build$/i, '')
        for (let n = 1; n < 100; n++) {
          const name = n === 1 ? `${base}.build` : `${base} (${n}).build`
          try {
            await fs.promises.writeFile(path.join(folder, name), f.text, { encoding: 'utf8', flag: 'wx' })
            written.push(name)
            break
          } catch (err) {
            if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err
          }
        }
      }
      this.logger.write(`info [PoB PoE2] Build Planner export: ${written.length} files`)
      this.publish({ error: undefined, message: exportSummary(path.join('Documents', 'My Games', 'Path of Exile 2', 'BuildPlanner'), written) })
    } catch (err) {
      this.publish({ error: `Couldn't make Build Planner files: ${(err as Error).message}`, message: undefined })
    } finally {
      this.exporting = false
    }
  }

  // Open a build from the PoB-PoE2 builds folder (the build panel's "Open in PoB"); no file: just the window
  async openBuild (buildFile?: string) {
    if (!buildFile) { await this.open(); return }
    if (!await this.ensure()) return
    if (!await this.openBuildFile(buildFile)) {
      this.publish({ error: 'Path of Building (PoE2) was not found after the download.', message: undefined })
    }
  }

  // a running PoB-PoE2 takes it from runtime\orbhoarder-open.txt (checked once a second);
  // else start it with --orbhoarder-import (fork, PoB-PoE2 #3)
  private async openBuildFile (buildFile: string): Promise<boolean> {
    const exe = findExe(pob2Dir())
    if (!exe) return false
    const request = path.join(path.dirname(exe), 'orbhoarder-open.txt')
    try {
      await fs.promises.writeFile(request, buildFile + '\n', 'utf8')
      await new Promise(resolve => setTimeout(resolve, 2500))
      if (!fs.existsSync(request)) return true
      await fs.promises.unlink(request)
    } catch {}
    const proc = spawn(exe, ['--orbhoarder-import', buildFile], { cwd: path.dirname(exe), detached: true, stdio: 'ignore' })
    proc.on('error', (err) => { this.publish({ error: `Can't start Path of Building (PoE2): ${err.message}` }) })
    proc.unref()
    return true
  }

  // Open the PoB-PoE2 window; `pasted`: a build link (opened in PoB) or a PoB code
  // (put on the clipboard for PoB's Import box).
  async open (pasted?: string) {
    let args: string[] = []
    let note: string | undefined
    if (pasted !== undefined) {
      const p = parsePob2Paste(pasted)
      if (p.kind === 'bad') { this.publish({ error: p.reason, message: undefined }); return }
      if (p.kind === 'link') {
        args = [p.uri]
        note = 'Opening the build in Path of Building (PoE2)…'
      } else {
        clipboard.writeText(p.code)
        note = 'Build code copied. In Path of Building: Import/Export Build → Import from code: Ctrl+V → Import.'
      }
    }
    if (!await this.ensure()) return
    const exe = findExe(pob2Dir())
    if (!exe) { this.publish({ state: 'error', error: 'Path of Building (PoE2) was not found after the download.' }); return }
    try {
      const proc = spawn(exe, args, { cwd: path.dirname(exe), detached: true, stdio: 'ignore' })
      proc.on('error', (err) => {
        this.publish({ error: `Can't start Path of Building (PoE2): ${err.message}`, message: undefined })
      })
      proc.unref()
      this.publish({ error: undefined, message: note })
    } catch (err) {
      this.publish({ error: `Can't start Path of Building (PoE2): ${(err as Error).message}`, message: undefined })
    }
  }
}
