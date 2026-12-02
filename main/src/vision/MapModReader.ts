// Deathloom fork (map scan, 2 Dec 2026): read the mod lines of the map / waystone
// tooltip under the mouse from a screenshot of the game window. Display only: no
// clicks, no keys, no game memory. The picture never leaves this PC.
//
// The game draws magic mod text in one blue (#8888FF, PoE1 and PoE2), so a colour
// mask in a band around the cursor finds the mod lines; each line is read on its own.
import * as Bindings from './wasm-bindings'
import { cv, tessApi } from './wasm-bindings'
import { findTextBands } from './text-bands'
import { hsvToU8, timeIt, type ImageData } from './utils'

// mod blue and its anti-aliased edges (HSV, full-range hue)
const MOD_HSV_MIN = hsvToU8(226, 28, 38)
const MOD_HSV_MAX = hsvToU8(254, 72, 100)
// line height the text is scaled to before reading
const OCR_LINE_HEIGHT = 40
const MAX_LINES = 24

export interface MapModLines {
  elapsed: number
  lines: Array<{ text: string, confidence: number }>
}

export class MapModReader {
  private constructor (
    private readonly hsvMin: any,
    private readonly hsvMax: any
  ) {}

  static create (): MapModReader {
    const hsvMin = new cv.Mat(3, 1, cv.CV_8U)
    hsvMin.data.set(MOD_HSV_MIN)
    const hsvMax = new cv.Mat(3, 1, cv.CV_8U)
    hsvMax.data.set(MOD_HSV_MAX)
    return new MapModReader(hsvMin, hsvMax)
  }

  // cursor: in screenshot pixels
  read (screenshot: ImageData, cursor: { x: number, y: number }): MapModLines {
    let elapsed = 0
    const { width: W, height: H } = screenshot
    // the tooltip sits beside the item under the cursor: a band about one screen
    // height wide around it holds the whole tooltip at any UI scale
    const half = Math.round(H * 0.55)
    const x0 = Math.max(0, Math.min(W - 1, Math.round(cursor.x) - half))
    const x1 = Math.max(x0 + 1, Math.min(W, Math.round(cursor.x) + half))

    const colorMat = Bindings.cvMatFromImage(screenshot)
    const band = colorMat.roi(new cv.Rect(x0, 0, x1 - x0, H))
    const mask = new cv.Mat()
    elapsed += timeIt(() => {
      cv.cvtColor(band, mask, cv.COLOR_BGR2HSV_FULL)
      cv.inRange(mask, this.hsvMin, this.hsvMax, mask)
    })

    const bands = findTextBands(mask.data, mask.cols, mask.rows, {
      // mod text at 720p … 4K with the game's UI scale
      minHeight: Math.max(6, Math.round(H * 0.007)),
      maxHeight: Math.round(H * 0.04),
      minRowPixels: 2,
      splitGap: 1.5,
      centreTolerance: Math.round(H * 0.08)
    }).slice(0, MAX_LINES)
    mask.delete()

    const lines: MapModLines['lines'] = []
    for (const b of bands) {
      const pad = Math.round(b.height * 0.25)
      const rx = Math.max(0, b.x - pad)
      const ry = Math.max(0, b.y - pad)
      const rw = Math.min(band.cols - rx, b.width + 2 * pad)
      const rh = Math.min(band.rows - ry, b.height + 2 * pad)
      const roi = band.roi(new cv.Rect(rx, ry, rw, rh))
      const big = new cv.Mat()
      const scale = OCR_LINE_HEIGHT / b.height
      elapsed += timeIt(() => {
        cv.resize(roi, big, new cv.Size(Math.round(rw * scale), Math.round(rh * scale)), 0, 0, cv.INTER_CUBIC)
        cv.cvtColor(big, big, cv.COLOR_BGR2HSV_FULL)
        cv.inRange(big, this.hsvMin, this.hsvMax, big)
        // dark text on white, with a margin, reads best
        cv.bitwise_not(big, big)
        cv.copyMakeBorder(big, big, 8, 8, 8, 8, cv.BORDER_CONSTANT, new cv.Scalar(255))
      })
      roi.delete()

      Bindings.ocrSetImage(big.data, big.cols, big.rows, big.channels())
      big.delete()
      tessApi.SetVariable('tessedit_pageseg_mode', '7') // single line
      elapsed += timeIt(() => { tessApi.Recognize() })
      const text = String(tessApi.GetUTF8Text()).replace(/\s+/g, ' ').trim()
      const confidence = tessApi.MeanTextConf()
      if (text.length >= 4 && confidence > 35) {
        lines.push({ text, confidence })
      }
    }
    band.delete()
    colorMat.delete()

    return { elapsed, lines }
  }
}
