import { parentPort } from 'worker_threads'
import * as Comlink from 'comlink'
import nodeEndpoint from 'comlink/dist/umd/node-adapter'
import * as Bindings from './wasm-bindings'
import { HeistGemFinder } from './HeistGemFinder'
import { MapModReader } from './MapModReader'
import { ImageData } from './utils'
import { readTextLines, type TextRegion } from './TextReader'

let _heistGems: HeistGemFinder
// Deathloom fork (map scan)
let _mapMods: MapModReader | undefined
let _changeLangPromise = Promise.resolve()

const WorkerBody = {
  async init (binDir: string) {
    await Bindings.init(binDir)
    _heistGems = await HeistGemFinder.create(binDir)
    _mapMods = MapModReader.create()
  },
  // Deathloom fork (map scan): false when the OCR files are missing (or not Windows)
  isReady () {
    return _mapMods != null
  },
  async changeLanguage (lang: string, binDir: string) {
    await _changeLangPromise
    _changeLangPromise = Bindings.changeLanguage(lang, binDir)
    await _changeLangPromise
  },
  async findHeistGems (screenshot: ImageData) {
    await _changeLangPromise
    return _heistGems.ocrScreenshot(screenshot)
  },
  // Deathloom fork: text lines in parts of the game window (essence scan)
  async readTextLines (screenshot: ImageData, regions: TextRegion[]) {
    await _changeLangPromise
    if (!_heistGems) throw new Error('OCR files missing')
    return readTextLines(screenshot, regions)
  },
  async readMapMods (screenshot: ImageData, cursor: { x: number, y: number }) {
    await _changeLangPromise
    if (!_mapMods) throw new Error('OCR not ready')
    return _mapMods.read(screenshot, cursor)
  }
}
Comlink.expose(WorkerBody, nodeEndpoint(parentPort!))

export type WorkerAPI = Comlink.Remote<typeof WorkerBody>
