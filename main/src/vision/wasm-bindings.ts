import fs from 'fs/promises'
import path from 'path'
import { pathToFileURL } from 'url'
import type { ImageData } from './utils'

let tessModule: any
export let tessApi: any
export let cv: any

const langMap = new Map([
  ['en', 'eng'],
  ['ru', 'rus'],
  // ['cmn-Hant', 'chi_tra'],
])

export async function init (binDir: string) {
  if (process.platform !== 'win32') {
    // so far only tested on Windows with BGRA images
    throw new Error('Unsupported platform')
  }

  const fileUrl = (name: string) => pathToFileURL(path.join(binDir, name)).href
  const tessInstantiate = (await import(fileUrl('tesseract-core-simd.js'))).default
  tessModule = await tessInstantiate()
  tessApi = new tessModule.TessBaseAPI()

  cv = await cvReady((await import(fileUrl('opencv.js'))).default)
}

// Deathloom fork: OpenCV.js 4.x hands back a "thenable" module that resolves to
// itself; awaiting it directly never finishes. Take the module out of it.
function cvReady (mod: any): Promise<any> {
  if (mod instanceof Promise) return mod
  if (typeof mod?.then !== 'function') return Promise.resolve(mod)
  return new Promise(resolve => {
    mod.then((ready: any) => {
      delete ready.then
      resolve(ready)
    })
  })
}

export async function changeLanguage (lang: string, binDir: string) {
  if (!langMap.has(lang)) {
    throw new Error('Unsupported language')
  }
  lang = langMap.get(lang)!
  const langData = await fs.readFile(path.join(binDir, `${lang}.traineddata`))
  tessModule.FS.writeFile(`${lang}.traineddata`, langData)
  if (tessApi.Init(null, lang, tessModule.OEM_DEFAULT)) {
    throw new Error('Could not initialize tesseract.')
  }
  tessModule.FS.unlink(`${lang}.traineddata`)
}

export function ocrSetImage (data: Uint8Array, width: number, height: number, bpp: number) {
  const imgPtr = tessModule._malloc(data.byteLength)
  tessModule.HEAPU8.set(data, imgPtr)
  if (bpp === 0) {
    tessApi.SetImage(imgPtr, width, height, 0, Math.ceil(width / 8))
  } else {
    tessApi.SetImage(imgPtr, width, height, bpp, width * bpp)
  }
  tessModule._free(imgPtr)
}

export function cvMatFromImage (img: ImageData) {
  const mat = new cv.Mat(img.height, img.width, cv.CV_8UC4)
  mat.data.set(img.data)
  return mat
}
