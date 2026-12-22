// Deathloom fork (22 Dec ideas, #9): the trade ledger and the farming log as CSV files
// for a spreadsheet. Pure (tested in tests/csv-export.test.mjs). Cells that a spreadsheet
// would read as a formula (=, +, -, @, tab, return) get a leading ' so a name copied from
// a trade whisper can't run anything when the file is opened.
import type { TradeEntry } from '../companion/ledger'
import type { FarmRun } from '../market-history/market-tools'

export type Cell = string | number | boolean | null | undefined

export function csvCell (v: Cell): string {
  if (v == null) return ''
  let s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv (rows: Cell[][]): string {
  // CRLF and a byte-order mark: Excel then opens the file as UTF-8 on Windows
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

function when (at: number): string {
  return Number.isFinite(at) && at > 0 ? new Date(at).toISOString().replace('T', ' ').slice(0, 19) : ''
}

export function ledgerCsv (list: TradeEntry[]): string {
  const rows: Cell[][] = [['When (UTC)', 'Bought or sold', 'Other player', 'Item', 'Price', 'League', 'Done']]
  for (const e of list) {
    if (!e || typeof e !== 'object') continue
    rows.push([when(e.at), e.direction === 'from' ? 'sold' : 'bought', e.char, e.item, e.price, e.league, e.done === true ? 'yes' : ''])
  }
  return toCsv(rows)
}

export function farmCsv (runs: FarmRun[], currency: string): string {
  const rows: Cell[][] = [['When (UTC)', 'League', 'Strategy', 'Mechanics', `Loot (${currency})`, `Cost (${currency})`, `Profit (${currency})`, 'Minutes']]
  for (const r of runs) {
    if (!r || typeof r !== 'object') continue
    const loot = Number(r.loot) || 0
    const cost = Number(r.cost) || 0
    rows.push([when(r.at), r.league ?? '', r.strategy, Array.isArray(r.mechanics) ? r.mechanics.join(' + ') : '',
      Math.round(loot * 10) / 10, Math.round(cost * 10) / 10, Math.round((loot - cost) * 10) / 10,
      Math.round((Number(r.ms) || 0) / 6000) / 10])
  }
  return toCsv(rows)
}

// "Orbhoarder-ledger-poe2-2026-12-22.csv"
export function csvFileName (what: 'ledger' | 'farming', game: 'poe1' | 'poe2', now: number): string {
  return `Orbhoarder-${what}-${game}-${new Date(now).toISOString().slice(0, 10)}.csv`
}
