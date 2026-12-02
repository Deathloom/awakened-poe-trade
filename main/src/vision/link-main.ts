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
  private api: Comlink.Remote<WorkerAPI>
  private lang = ''

  private constructor () {
    const worker = new Worker(__dirname + '/vision.js')
    this.api = Comlink.wrap<WorkerAPI>(nodeEndpoint(worker))
  }

  static async create () {
    const worker = new OcrWorker()
    try {
      await worker.api.init(worker.binDir, worker.userDir)
    } catch {}
    return worker
  }

  async updateOptions (lang: string) {
    try {
      if (lang !== this.lang) {
        await this.api.changeLanguage(lang, this.binDir)
      }
    } catch {} finally {
      this.lang = lang
    }
  }

  async isReady (): Promise<boolean> {
    try { return await this.api.isReady() } catch { return false }
  }

  async readMapMods (image: ImageData, cursor: { x: number, y: number }) {
    return await this.api.readMapMods(
      Comlink.transfer(image, [image.data.buffer]), cursor)
  }

  async findHeistGems (image: ImageData) {
    const result = await this.api.findHeistGems(
      Comlink.transfer(image, [image.data.buffer]))
    return result
  }

  // Deathloom fork: text lines in parts of the game window (essence scan)
  async readTextLines (image: ImageData, regions: TextRegion[]) {
    return await this.api.readTextLines(
      Comlink.transfer(image, [image.data.buffer]), regions)
  }
}
