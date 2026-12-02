// Deathloom fork (map scan, 2 Dec 2026): turn the mod lines read from the screen
// (OCR, so letters can be off) into the game's own mod text, by finding the closest
// known map / waystone mod and putting the numbers that were read back in.
// Pure: the list of known mod texts is passed in (tests run without the game data).

export interface ScannedLine {
  // as read from the screen
  read: string
  // the game's text with the numbers read, or null when nothing was close enough
  text: string | null
  // 0..1, 1 = the line matched a known mod exactly
  score: number
}

const NUMBER = /(?<![A-Za-z\d.])[+-]?\d+(?:\.\d+)?(?![A-Za-z\d])/g

// letters OCR often reads in place of digits inside a number ("4O%", "l5")
function fixDigits (line: string): string {
  return line.replace(/(?<![A-Za-z])[+-]?[\dOoIlS|]*\d[\dOoIlS|]*%?(?![A-Za-z])/g, tok =>
    tok.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5'))
}

export function cleanOcrLine (line: string): string {
  return fixDigits(line
    .replace(/[‘’`´]/g, '\'')
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, '-')
    .replace(/\s+/g, ' ')
    .trim())
}

// the shape of a line: numbers as #, letters only, lower case
export function shapeOf (line: string): string {
  return line
    .replace(NUMBER, '#')
    .toLowerCase()
    .replace(/[^a-z#%]/g, '')
}

function distance (a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev = new Array<number>(b.length + 1)
  let cur = new Array<number>(b.length + 1)
  for (let j = 0; j <= b.length; ++j) prev[j] = j
  for (let i = 1; i <= a.length; ++i) {
    cur[0] = i
    let rowMin = cur[0]
    for (let j = 1; j <= b.length; ++j) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (cur[j] < rowMin) rowMin = cur[j]
    }
    if (rowMin > limit) return limit + 1
    ;[prev, cur] = [cur, prev]
  }
  return prev[b.length]
}

export interface ModIndex {
  texts: string[]
  shapes: string[]
}

// texts: the game's mod lines with # for numbers (multi-line mods: one entry per line)
export function buildModIndex (texts: Iterable<string>): ModIndex {
  const seen = new Set<string>()
  const out: ModIndex = { texts: [], shapes: [] }
  for (const t of texts) {
    for (const line of t.split('\n')) {
      if (!line || seen.has(line)) continue
      seen.add(line)
      out.texts.push(line)
      out.shapes.push(shapeOf(line))
    }
  }
  return out
}

// put the numbers read into the #s of the game's text (in order)
function fillNumbers (template: string, read: string): string | null {
  const nums = read.match(NUMBER) ?? []
  const holes = template.split('#').length - 1
  if (holes === 0) return template
  if (nums.length !== holes) return null
  let i = 0
  return template.replace(/#/g, () => {
    const n = nums[i++]
    // the template carries its own sign ("+#%"): keep only the digits
    return /[+-]#/.test(template) ? n.replace(/^[+-]/, '') : n
  })
}

export function matchScannedLine (raw: string, index: ModIndex): ScannedLine {
  const read = cleanOcrLine(raw)
  const shape = shapeOf(read)
  if (shape.length < 4) return { read, text: null, score: 0 }
  // about one wrong letter in eight is still the same mod
  const limit = Math.max(2, Math.floor(shape.length / 8))
  let best = -1
  let bestDist = limit + 1
  for (let i = 0; i < index.shapes.length; ++i) {
    const d = distance(shape, index.shapes[i], Math.min(limit, bestDist))
    if (d < bestDist) {
      bestDist = d
      best = i
      if (d === 0) break
    }
  }
  if (best === -1) return { read, text: null, score: 0 }
  const text = fillNumbers(index.texts[best], read)
  return {
    read,
    text,
    score: text == null ? 0 : 1 - bestDist / Math.max(shape.length, 1)
  }
}

export function matchScannedLines (lines: string[], index: ModIndex): ScannedLine[] {
  return lines.map(l => matchScannedLine(l, index))
}

// PoE1: item text the normal map check can parse (a rare map with these mods, in
// the advanced format the game copies since 3.29: a "{ Prefix Modifier }" line per mod).
// Lines that matched nothing are kept as read, so they show as "not recognized".
export function scanItemText (lines: ScannedLine[], strings: { itemClass: string, rarity: string, rare: string, mapBase: string, name: string, modLine: string }): string {
  return [
    `${strings.itemClass}Maps`,
    `${strings.rarity}${strings.rare}`,
    strings.name,
    strings.mapBase,
    '--------',
    ...lines.flatMap(l => [`{ ${strings.modLine} }`, l.text ?? l.read])
  ].join('\n')
}

// drop what the colour mask also catches but isn't a mod: blue property values
// ("+80%"), and a magic map's blue name ("… Strand Map of Toughness")
export function keepScannedLine (line: ScannedLine): boolean {
  if (line.text) return true
  const letters = shapeOf(line.read).replace(/[#%]/g, '')
  if (letters.length < 6) return false
  if (/\b(Map|Waystone)\b/i.test(line.read) && !/\d/.test(line.read)) return false
  return true
}
