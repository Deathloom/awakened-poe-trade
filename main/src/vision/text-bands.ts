// Deathloom fork (map scan, 2 Dec 2026): find the text lines of one colour in a
// screenshot mask (1 = pixel has the colour). Pure JS, no OpenCV, so it can be tested.
// The game draws an item's mod lines centred in its tooltip, one under the other.

export interface TextBand {
  x: number
  y: number
  width: number
  height: number
  pixels: number
}

export interface BandOptions {
  // a text line is this many rows high, at least / at most
  minHeight: number
  maxHeight: number
  // rows with fewer lit pixels than this count as empty
  minRowPixels?: number
  // a horizontal gap wider than this (× line height) splits a row into pieces
  splitGap?: number
  // lines whose centre is further than this from the others' are dropped (px)
  centreTolerance?: number
}

export function findTextBands (mask: Uint8Array, width: number, height: number, opts: BandOptions): TextBand[] {
  const minRow = opts.minRowPixels ?? 2
  const rows = new Uint32Array(height)
  for (let y = 0; y < height; ++y) {
    let n = 0
    const off = y * width
    for (let x = 0; x < width; ++x) {
      if (mask[off + x]) n++
    }
    rows[y] = n
  }

  // runs of lit rows; a gap of 1–2 rows (thin letters, anti-aliasing) does not end a line
  const runs: Array<[number, number]> = []
  let start = -1
  let gap = 0
  for (let y = 0; y < height; ++y) {
    if (rows[y] >= minRow) {
      if (start === -1) start = y
      gap = 0
    } else if (start !== -1) {
      gap++
      if (gap > 2) {
        runs.push([start, y - gap + 1])
        start = -1
        gap = 0
      }
    }
  }
  if (start !== -1) runs.push([start, height - gap])

  const bands: TextBand[] = []
  for (const [y0, y1] of runs) {
    const h = y1 - y0
    if (h < opts.minHeight || h > opts.maxHeight) continue

    const cols = new Uint32Array(width)
    for (let y = y0; y < y1; ++y) {
      const off = y * width
      for (let x = 0; x < width; ++x) {
        if (mask[off + x]) cols[x]++
      }
    }
    // pieces of the row split by wide gaps; keep the one with the most pixels
    const maxGap = Math.max(4, Math.round((opts.splitGap ?? 1.5) * h))
    let best: TextBand | null = null
    let px0 = -1
    let pxLast = -1
    let count = 0
    const flush = () => {
      if (px0 === -1) return
      const band = { x: px0, y: y0, width: pxLast - px0 + 1, height: h, pixels: count }
      if (!best || band.pixels > best.pixels) best = band
      px0 = -1
      count = 0
    }
    for (let x = 0; x < width; ++x) {
      if (cols[x]) {
        if (px0 !== -1 && x - pxLast > maxGap) flush()
        if (px0 === -1) px0 = x
        pxLast = x
        count += cols[x]
      }
    }
    flush()
    const found = best as TextBand | null
    // a line of text is wider than it is high (drops single icons and dots)
    if (found && found.width >= found.height * 2) bands.push(found)
  }

  if (bands.length < 2 || opts.centreTolerance == null) return bands
  const centres = bands.map(b => b.x + b.width / 2).sort((a, b) => a - b)
  const median = centres[Math.floor(centres.length / 2)]
  return bands.filter(b => Math.abs(b.x + b.width / 2 - median) <= opts.centreTolerance!)
}
