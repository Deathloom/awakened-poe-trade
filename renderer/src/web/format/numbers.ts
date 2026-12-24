// Deathloom fork (idea 27): one number format everywhere. Every panel shows counts
// and amounts the same way: in full with commas up to 9,999 (1,234), shortened from
// 10,000 (12k, 123k, 1.2M, 3.4B), one decimal only while the short form is under 10.
// No locale: the same on every PC. Pure (unit-tested in tests/numbers.test.mjs).

// 1234567 → "1,234,567"
export function wholeNumber (n: number): string {
  if (!Number.isFinite(n)) return '0'
  const r = Math.round(n)
  const s = String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return r < 0 ? `-${s}` : s
}

const UNITS: Array<[number, string]> = [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']]

// 1234 → "1,234", 12345 → "12k", 1234567 → "1.2M"
export function shortNumber (n: number): string {
  if (!Number.isFinite(n)) return '0'
  const a = Math.abs(n)
  if (a < 1e4) return wholeNumber(n)
  for (const [size, unit] of UNITS) {
    if (a < size) continue
    const v = a / size
    let text = v < 10 ? String(Number(v.toFixed(1))) : String(Math.round(v))
    // 999.6k rounds to 1000k: show the next unit instead
    if (text === '1000' && unit !== 'B') text = unit === 'k' ? '1M' : '1B'
    else text += unit
    return n < 0 ? `-${text}` : text
  }
  return wholeNumber(n)
}

// 100 ideas #72: rows as tab-separated text (paste into Discord, Excel or Sheets).
// Tabs and line breaks inside a cell become spaces.
export function toTsv (rows: ReadonlyArray<ReadonlyArray<string | number>>): string {
  return rows.map(r => r.map(c => String(c).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n')
}
