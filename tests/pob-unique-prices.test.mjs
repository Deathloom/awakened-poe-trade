// Deathloom fork (B4): poe.ninja unique prices file for PoB's unique list.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const r = await import('./.build/pob-unique-prices.mjs')
const m = await import('./.build/pob-unique-prices-main.mjs')

const ITEMS = [
  { ns: 'UNIQUE', name: 'Headhunter', variant: 'Leather Belt', chaos: 9000 },
  { ns: 'UNIQUE', name: 'Tabula Rasa', variant: 'Simple Robe', chaos: 12 },
  { ns: 'UNIQUE', name: 'Tabula Rasa', variant: 'Simple Robe, 6L', chaos: 15 },
  { ns: 'UNIQUE', name: 'Kaom\'s Heart', variant: 'Glorious Plate', chaos: 40 },
  { ns: 'UNIQUE', name: 'Kaom\'s Heart', variant: 'Foulborn, Glorious Plate', chaos: 120.44 },
  { ns: 'ITEM', name: 'Divine Orb', chaos: 200 },
  { ns: 'UNIQUE', name: 'Bad\tname', chaos: 1 },
  { ns: 'UNIQUE', name: 'Zero', chaos: 0 }
]

test('PoB prices: one line per unique, cheapest and dearest, 6L skipped', () => {
  const text = r.uniquePriceFile(ITEMS, { game: 'poe1', league: 'Covens', divRate: 200, now: 1_700_000_000_000 })
  const lines = text.trim().split('\n')
  assert.equal(lines[0], '#orbhoarder-unique-prices v1\tpoe1\tCovens\tc\t200\t1700000000')
  assert.deepEqual(lines.slice(1), [
    'Bad name\t1\t1',
    'Headhunter\t9000\t9000',
    'Kaom\'s Heart\t40\t120',
    'Tabula Rasa\t12\t12'
  ])
})

test('PoB prices: PoE2 file is in exalted', () => {
  const text = r.uniquePriceFile([{ ns: 'UNIQUE', name: 'Astramentis', chaos: 3.14 }], { game: 'poe2', league: 'Forbidden Rites', divRate: undefined, now: 0 })
  assert.equal(text, '#orbhoarder-unique-prices v1\tpoe2\tForbidden Rites\tex\t0\t0\nAstramentis\t3.1\t3.1\n')
})

test('PoB prices: main writes only valid files, to runtime, throttled', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pobp-'))
  const logs = []
  const w = new m.PobUniquePrices(() => dir, l => logs.push(l))
  const ok = '#orbhoarder-unique-prices v1\tpoe1\tCovens\tc\t200\t1\nX\t1\t1\n'
  w.write('poe1', ok, 1_000_000)
  assert.equal(existsSync(join(dir, 'runtime', m.POB_PRICE_FILE)), false) // no runtime folder: nothing
  mkdirSync(join(dir, 'runtime'))
  w.write('poe1', 'not a price file', 1_000_000)
  w.write('poe3', ok, 1_000_000)
  w.write('poe2', ok, 1_000_000) // header says poe1
  assert.equal(existsSync(join(dir, 'runtime', m.POB_PRICE_FILE)), false)
  w.write('poe1', ok, 1_000_000)
  assert.equal(readFileSync(join(dir, 'runtime', m.POB_PRICE_FILE), 'utf8'), ok)
  w.write('poe1', ok.replace('X', 'Y'), 1_000_000 + 60_000)
  assert.equal(readFileSync(join(dir, 'runtime', m.POB_PRICE_FILE), 'utf8'), ok) // within 5 min
  assert.equal(m.validPriceFile('poe1', ok + 'x'.repeat(1_000_001)), false)
})
