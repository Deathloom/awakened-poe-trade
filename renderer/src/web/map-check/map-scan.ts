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
  // matched through a fix the user picked earlier (see ScanFixes)
  fixed?: boolean
}

// Deathloom fork (scan fixes, 4 Dec 2026): mods the user picked for lines the scan
// misread. Key: the shape of the line as read (fixKey); value: the game's mod text
// with # for numbers. Kept per game in local storage (scan-fixes.ts).
export type ScanFixes = Record<string, string>

export function fixKey (read: string): string {
  return shapeOf(cleanOcrLine(read))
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

// like fillNumbers, but extra numbers read (OCR noise) are dropped: for mods the user
// picked, where the template is known to be right
function fillNumbersLoose (template: string, read: string): string | null {
  const exact = fillNumbers(template, read)
  if (exact != null) return exact
  const nums = read.match(NUMBER) ?? []
  const holes = template.split('#').length - 1
  if (nums.length < holes) return null
  const signed = /[+-]#/.test(template)
  let i = 0
  return template.replace(/#/g, () => {
    const n = nums[i++]
    return signed ? n.replace(/^[+-]/, '') : n
  })
}

interface Match { line: ScannedLine, entry: number }

function matchOne (raw: string, index: ModIndex, fixes?: ScanFixes): Match {
  const read = cleanOcrLine(raw)
  const shape = shapeOf(read)
  const fix = fixes?.[shape]
  if (fix) {
    const text = fillNumbersLoose(fix, read)
    if (text != null) {
      return { line: { read, text, score: 1, fixed: true }, entry: index.texts.indexOf(fix) }
    }
  }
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

export function matchScannedLine (raw: string, index: ModIndex, fixes?: ScanFixes): ScannedLine {
  return matchOne(raw, index, fixes).line
}

export function matchScannedLines (lines: string[], index: ModIndex, fixes?: ScanFixes): ScannedLine[] {
  const out: ScannedLine[] = []
  let prevEntry = -1
  for (let i = 0; i < lines.length; ++i) {
    let m = matchOne(lines[i], index, fixes)
    // a long line the tooltip (or the line finder) split in two
    if (m.entry === -1 && i + 1 < lines.length) {
      const joined = matchOne(`${lines[i]} ${lines[i + 1]}`, index, fixes)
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

export interface ModSuggestion {
  // the game's mod text with # (what a fix remembers)
  template: string
  // with the numbers read put in, or the template when they don't fit
  text: string
}

// the closest known mods to a line, for the user to pick from (closest first).
// Looser than the matcher: a line the matcher gave up on still gets suggestions.
export function suggestMods (raw: string, index: ModIndex, count = 5): ModSuggestion[] {
  const read = cleanOcrLine(raw)
  const shape = shapeOf(read)
  if (shape.length < 3) return []
  const limit = Math.max(4, Math.floor(shape.length / 2))
  const scored: Array<{ i: number, d: number }> = []
  for (let i = 0; i < index.shapes.length; ++i) {
    const d = distance(shape, index.shapes[i], limit)
    if (d <= limit) scored.push({ i, d })
  }
  scored.sort((a, b) => a.d - b.d || a.i - b.i)
  return scored.slice(0, count).map(({ i }) => ({
    template: index.texts[i],
    text: fillNumbersLoose(index.texts[i], read) ?? index.texts[i]
  }))
}

// typed search over the known mods (every word must appear), for when no suggestion fits
export function searchMods (query: string, index: ModIndex, read: string, count = 8): ModSuggestion[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const out: ModSuggestion[] = []
  for (const t of index.texts) {
    const lower = t.toLowerCase()
    if (!words.every(w => lower.includes(w))) continue
    out.push({ template: t, text: fillNumbersLoose(t, cleanOcrLine(read)) ?? t })
    if (out.length >= count) break
  }
  return out
}

// a line worth offering a fix for: not recognized, or matched with letters changed
export function needsCheck (line: ScannedLine): boolean {
  return !line.text || (!line.fixed && line.score < 1)
}
