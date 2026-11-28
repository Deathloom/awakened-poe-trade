// Deathloom fork (B3): PoB lite for PoE2 (see pob2-lite.ts). Downloads the pinned
// PathOfBuilding-PoE2 into %LOCALAPPDATA%\Loot Goblin\PathOfBuilding-PoE2 the first
// time it's opened (file by file from its manifest, hash-checked, like the PoE1
// PoB), checks for a pin change once per app start when it's there, and opens the
// window, optionally with a pasted build.

import { net, clipboard } from 'electron'
import { spawn } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import type { Pob2State } from '../../../ipc/types'
import type { ServerEvents } from '../server'
import type { Logger } from '../RemoteLogger'
import { syncPob, readLocalManifest, type FetchFn } from './PobDownload'
import { APP_DOCS_FOLDER } from './defaults'
import { POB2_PIN, POB2_RAW_BASE, POB2_EXE_NAMES, POB2_VERSION, parsePob2Paste } from './pob2-lite'

export function pob2Dir (): string {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  return path.join(local, APP_DOCS_FOLDER, 'PathOfBuilding-PoE2')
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
      else this.publish()
    })
  }

  private publish (patch: Partial<Pob2State> = {}) {
    this.state = { ...this.state, ...patch }
    this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::pob2-state', payload: this.state })
  }

  // download (first time) or move to the pinned release; true when PoB-PoE2 can start
  private ensure (): Promise<boolean> {
    if (this.running) return this.running
    this.running = this.run().finally(() => { this.running = null })
    return this.running
  }

  private async run (): Promise<boolean> {
    const dir = pob2Dir()
    if (this.checked && findExe(dir)) return true
    if (installedAtPin(dir)) { this.checked = true; return true }
    const fresh = !findExe(dir)
    this.publish({ state: fresh ? 'installing' : 'updating', error: undefined, message: 'Getting the file list…', done: 0, total: 0 })
    try {
      await fs.promises.mkdir(dir, { recursive: true })
      const res = await syncPob(dir, {
        fetch: net.fetch as unknown as FetchFn,
        ref: POB2_PIN,
        rawBase: POB2_RAW_BASE,
        bundledCfg: false,
        full: fresh,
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
      this.publish({ state: 'ready', version: res.version, message: undefined, error: undefined })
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
