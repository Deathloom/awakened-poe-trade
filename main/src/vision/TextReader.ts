// Deathloom fork: generic "read the text in a part of the game window" step for
// the screen-reading tools (essence scan). Screenshot only: crops the area,
// keeps the bright text on the dark game background and runs Tesseract on it.
// No game memory, no input sent to the game.
import * as Bindings from './wasm-bindings'
import { cv, tessApi } from './wasm-bindings'
import { timeIt, type ImageData } from './utils'

// fractions (0..1) of the game window
export interface TextRegion {
  x: number
  y: number
  w: number
  h: number
}

export interface TextLinesResult {
  elapsed: number
  // the lines read in each region, in the order given
  regions: string[][]
}

// small text reads better at about this height in pixels per line
const MIN_ROI_HEIGHT = 300

export function clampRegion (r: TextRegion, width: number, height: number) {
  const x = Math.max(0, Math.min(width - 1, Math.round(r.x * width)))
  const y = Math.max(0, Math.min(height - 1, Math.round(r.y * height)))
  const w = Math.max(1, Math.min(width - x, Math.round(r.w * width)))
  const h = Math.max(1, Math.min(height - y, Math.round(r.h * height)))
  return { x, y, w, h }
}

export function readTextLines (screenshot: ImageData, regions: TextRegion[]): TextLinesResult {
  let elapsed = 0
  const regionLines: string[][] = []
  const colorMat = Bindings.cvMatFromImage(screenshot)
  try {
    for (const region of regions) {
      const lines: string[] = []
      regionLines.push(lines)
      const r = clampRegion(region, screenshot.width, screenshot.height)
      if (r.w < 8 || r.h < 8) continue
      const roi = colorMat.roi(new cv.Rect(r.x, r.y, r.w, r.h))
      const gray = new cv.Mat()
      elapsed += timeIt(() => {
        cv.cvtColor(roi, gray, cv.COLOR_BGRA2GRAY)
        if (r.h < MIN_ROI_HEIGHT) {
          const k = Math.min(3, MIN_ROI_HEIGHT / r.h)
          cv.resize(gray, gray, new cv.Size(Math.round(r.w * k), Math.round(r.h * k)), 0, 0, cv.INTER_CUBIC)
        }
        // bright text on a dark background -> black text on white for Tesseract
        cv.threshold(gray, gray, 0, 255, cv.THRESH_BINARY_INV | cv.THRESH_OTSU)
      })
      roi.delete()
      Bindings.ocrSetImage(gray.data, gray.cols, gray.rows, gray.channels())
      gray.delete()
      tessApi.SetVariable('tessedit_pageseg_mode', '6') // a block of text
      elapsed += timeIt(() => { tessApi.Recognize() })
      const text: string = tessApi.GetUTF8Text() ?? ''
      for (const line of text.split('\n')) {
        const t = line.trim()
        if (t.length >= 3) lines.push(t)
      }
    }
  } finally {
    colorMat.delete()
  }
  return { elapsed, regions: regionLines }
}
