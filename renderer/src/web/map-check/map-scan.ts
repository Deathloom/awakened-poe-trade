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
  // the second (third…) line of a multi-line mod: same mod as the line before
  continues?: boolean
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
  // the next line of the same multi-line mod ('' when it is the last / only line)
  next: string[]
}

// texts: the game's mod lines with # for numbers (multi-line mods: one entry per line).
// Earlier texts win ties, so pass the map / waystone mods first and other mods after.
export function buildModIndex (texts: Iterable<string>): ModIndex {
  const seen = new Set<string>()
  const out: ModIndex = { texts: [], shapes: [], next: [] }
  for (const t of texts) {
    const lines = t.split('\n')
    lines.forEach((line, i) => {
      if (!line || seen.has(line)) return
      seen.add(line)
      out.texts.push(line)
      out.shapes.push(shapeOf(line))
      out.next.push(lines[i + 1] ?? '')
    })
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

interface Match { line: ScannedLine, entry: number }

function matchOne (raw: string, index: ModIndex): Match {
  const read = cleanOcrLine(raw)
  const shape = shapeOf(read)
  if (shape.length < 4) return { line: { read, text: null, score: 0 }, entry: -1 }
  // about one wrong letter in eight is still the same mod
  const limit = Math.max(2, Math.floor(shape.length / 8))
  let best = -1
  let bestDist = limit + 1
  let bestText: string | null = null
  for (let i = 0; i < index.shapes.length; ++i) {
    const d = distance(shape, index.shapes[i], Math.min(limit, bestDist - 1))
    if (d >= bestDist) continue
    // a mod whose numbers don't fit what was read isn't this line: keep looking
    const text = fillNumbers(index.texts[i], read)
    if (text == null) continue
    bestDist = d
    best = i
    bestText = text
    if (d === 0) break
  }
  if (best === -1) return { line: { read, text: null, score: 0 }, entry: -1 }
  return {
    line: { read, text: bestText, score: 1 - bestDist / Math.max(shape.length, 1) },
    entry: best
  }
}

export function matchScannedLine (raw: string, index: ModIndex): ScannedLine {
  return matchOne(raw, index).line
}

export function matchScannedLines (lines: string[], index: ModIndex): ScannedLine[] {
  const out: ScannedLine[] = []
  let prevEntry = -1
  for (let i = 0; i < lines.length; ++i) {
    let m = matchOne(lines[i], index)
    // a long line the tooltip (or the line finder) split in two
    if (m.entry === -1 && i + 1 < lines.length) {
      const joined = matchOne(`${lines[i]} ${lines[i + 1]}`, index)
      if (joined.entry !== -1) { m = joined; ++i }
    }
    // second line of a multi-line mod: same mod as the line before
    if (m.entry !== -1 && prevEntry !== -1 && index.next[prevEntry] === index.texts[m.entry]) {
      m.line.continues = true
    }
    prevEntry = m.entry
    out.push(m.line)
  }
  return out
}

// PoE1: item text the normal map check can parse (a rare map with these mods, in
// the advanced format the game copies since 3.29: a "{ Prefix Modifier }" line per mod).
// Lines that matched nothing are kept as read, so they show as "not recognized".
// The lines of a multi-line mod stay under one header, so the parser reads them as one.
export function scanItemText (lines: ScannedLine[], strings: { itemClass: string, rarity: string, rare: string, mapBase: string, name: string, modLine: string }): string {
  return [
    `${strings.itemClass}Maps`,
    `${strings.rarity}${strings.rare}`,
    strings.name,
    strings.mapBase,
    '--------',
    ...lines.flatMap(l => l.continues ? [l.text ?? l.read] : [`{ ${strings.modLine} }`, l.text ?? l.read])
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
