// Deathloom fork (22 Dec ideas, #9): ledger and farming log as CSV (csv-export.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
const c = await import('./.build/csv-export.mjs')

test('cells: quotes, commas and line breaks are escaped', () => {
  assert.equal(c.csvCell('a,b'), '"a,b"')
  assert.equal(c.csvCell('say "hi"'), '"say ""hi"""')
  assert.equal(c.csvCell('two\nlines'), '"two\nlines"')
  assert.equal(c.csvCell(null), '')
  assert.equal(c.csvCell(NaN), '')
  assert.equal(c.csvCell(-3), '-3')
})

test('cells: text a spreadsheet would run as a formula gets a leading quote', () => {
  assert.equal(c.csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"')
  assert.equal(c.csvCell('+1'), "'+1")
  assert.equal(c.csvCell('@SUM(A1)'), "'@SUM(A1)")
  assert.equal(c.csvCell('-5 chaos'), "'-5 chaos")
})

test('ledger: one row per trade with a header, BOM and CRLF', () => {
  const s = c.ledgerCsv([
    { id: '1', at: Date.UTC(2026, 11, 22, 10, 0, 0), direction: 'from', char: 'Buyer', item: 'Headhunter', price: '30 divine', league: 'Keepers', done: true },
    { id: '2', at: Date.UTC(2026, 11, 22, 11, 0, 0), direction: 'to', char: '=evil', item: 'Chaos, Orb', price: '1 chaos', league: 'Keepers' },
    null
  ])
  assert.ok(s.startsWith('\uFEFFWhen (UTC),Bought or sold'))
  const lines = s.trim().split('\r\n')
  assert.equal(lines.length, 3)
  assert.equal(lines[1], '2026-12-22 10:00:00,sold,Buyer,Headhunter,30 divine,Keepers,yes')
  assert.equal(lines[2], "2026-12-22 11:00:00,bought,'=evil,\"Chaos, Orb\",1 chaos,Keepers,")
})

test('farming: profit and minutes worked out, currency named in the header', () => {
  const s = c.farmCsv([{ id: 'a', strategy: 'Essence', mechanics: ['Essence', 'Breach'], loot: 120.44, cost: 20, ms: 330000, at: Date.UTC(2026, 0, 2) }], 'exalted')
  const lines = s.trim().split('\r\n')
  assert.match(lines[0], /Loot \(exalted\)/)
  assert.equal(lines[1], '2026-01-02 00:00:00,,Essence,Essence + Breach,120.4,20,100.4,5.5')
})

test('file name says what, which game and the day', () => {
  assert.equal(c.csvFileName('ledger', 'poe2', Date.UTC(2026, 11, 22)), 'Orbhoarder-ledger-poe2-2026-12-22.csv')
})
