import { Worker } from 'worker_threads'
import * as Comlink from 'comlink'
import nodeEndpoint from 'comlink/dist/umd/node-adapter'
import type { WorkerAPI } from './link-worker'
import type { ImageData } from './utils'
import type { TextRegion } from './TextReader'
import { app } from 'electron'
import path from 'path'

export class OcrWorker {
  // Deathloom fork: the OCR files ship with the app (resources/ocr, from npm, see
  // build/script.mjs). Only the Heist gem search's heist-lock.bmp (a crop of the
  // game's UI, so not shipped) still goes in the user's apt-data/cv-ocr folder.
  private binDir = app.isPackaged
    ? path.join(process.resourcesPath, 'ocr')
    : path.join(__dirname, 'ocr')
  private userDir = path.join(app.getPath('userData'), 'apt-data/cv-ocr')
  private lang = ''
  // review 12 Dec 2026: Tesseract + OpenCV (~160 MB, ~0.5 s) load on the first scan, not
  // at start (hotkeys and the overlay page no longer wait for them), and are let go
  // again after IDLE_MS without a scan
  private worker: Worker | null = null
  private loading: Promise<Comlink.Remote<WorkerAPI>> | null = null
  private idleTimer: ReturnType<typeof setTimeout> | null = null
  private busy = 0

  static async create () {
    return new OcrWorker()
  }

  private async api (): Promise<Comlink.Remote<WorkerAPI>> {
    if (!this.loading) {
      const worker = new Worker(__dirname + '/vision.js')
      this.worker = worker
      const api = Comlink.wrap<WorkerAPI>(nodeEndpoint(worker))
      this.loading = (async () => {
        try {
          await api.init(this.binDir, this.userDir)
          if (this.lang) await api.changeLanguage(this.lang, this.binDir)
        } catch {}
        return api
      })()
      worker.on('exit', () => {
        if (this.worker === worker) { this.worker = null; this.loading = null }
      })
    }
    return await this.loading
  }

  // runs a job on the worker; the idle clock restarts when it ends
  private async use<T> (job: (api: Comlink.Remote<WorkerAPI>) => Promise<T>): Promise<T> {
    this.busy++
    if (this.idleTimer) { clearTimeout(this.idleTimer); this.idleTimer = null }
    try {
      return await job(await this.api())
    } finally {
      this.busy--
      if (!this.busy) {
        this.idleTimer = setTimeout(() => {
          this.idleTimer = null
          if (this.busy || !this.worker) return
          const w = this.worker
          this.worker = null
          this.loading = null
          void w.terminate()
        }, OcrWorker.IDLE_MS)
        this.idleTimer.unref?.()
      }
    }
  }

  static IDLE_MS = 10 * 60 * 1000

  async updateOptions (lang: string) {
    if (lang === this.lang) return
    this.lang = lang
    // not loaded yet: the language is applied when it loads
    if (!this.loading) return
    try {
      await this.use(async (api) => { await api.changeLanguage(lang, this.binDir) })
    } catch {}
  }

  async isReady (): Promise<boolean> {
    try { return await this.use(async (api) => await api.isReady()) } catch { return false }
  }

  async readMapMods (image: ImageData, cursor: { x: number, y: number }) {
    return await this.use(async (api) => await api.readMapMods(
      Comlink.transfer(image, [image.data.buffer]), cursor))
  }

  async findHeistGems (image: ImageData) {
    return await this.use(async (api) => await api.findHeistGems(
      Comlink.transfer(image, [image.data.buffer])))
  }

  // Deathloom fork: text lines in parts of the game window (essence scan)
  async readTextLines (image: ImageData, regions: TextRegion[]) {
    return await this.use(async (api) => await api.readTextLines(
      Comlink.transfer(image, [image.data.buffer]), regions))
  }
}
