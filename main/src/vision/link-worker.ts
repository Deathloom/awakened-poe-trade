import { parentPort } from 'worker_threads'
import * as Comlink from 'comlink'
import nodeEndpoint from 'comlink/dist/umd/node-adapter'
import * as Bindings from './wasm-bindings'
import { HeistGemFinder } from './HeistGemFinder'
import { MapModReader } from './MapModReader'
import { ImageData } from './utils'
import { readTextLines, type TextRegion } from './TextReader'

let _heistGems: HeistGemFinder | undefined
// Deathloom fork: OCR loaded (the shipped files), without the Heist gem search's image
let _ocrReady = false
// Deathloom fork (map scan)
let _mapMods: MapModReader | undefined
let _changeLangPromise = Promise.resolve()

const WorkerBody = {
  async init (binDir: string, userDir: string) {
    await Bindings.init(binDir)
    _mapMods = MapModReader.create()
    _ocrReady = true
    // Deathloom fork: the Heist gem search also needs heist-lock.bmp from the user's
    // folder; map scan and essence scan work without it
    try {
      _heistGems = await HeistGemFinder.create(userDir)
    } catch {}
  },
  // Deathloom fork (map scan): false when OCR couldn't load (or not Windows)
  isReady () {
    return _ocrReady && _mapMods != null
  },
  async changeLanguage (lang: string, binDir: string) {
    await _changeLangPromise
    _changeLangPromise = Bindings.changeLanguage(lang, binDir)
    await _changeLangPromise
  },
  async findHeistGems (screenshot: ImageData) {
    await _changeLangPromise
    if (!_heistGems) throw new Error('heist-lock.bmp missing')
    return _heistGems.ocrScreenshot(screenshot)
  },
  // Deathloom fork: text lines in parts of the game window (essence scan)
  async readTextLines (screenshot: ImageData, regions: TextRegion[]) {
    await _changeLangPromise
    if (!_ocrReady) throw new Error('OCR not ready')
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
