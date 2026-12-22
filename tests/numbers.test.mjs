// Deathloom fork (idea 27): one number format everywhere
import test from 'node:test'
import assert from 'node:assert/strict'
const f = await import('./.build/numbers.mjs')

test('whole numbers get commas, the same on every PC', () => {
  assert.equal(f.wholeNumber(0), '0')
  assert.equal(f.wholeNumber(999.6), '1,000')
  assert.equal(f.wholeNumber(1234567), '1,234,567')
  assert.equal(f.wholeNumber(-4321), '-4,321')
  assert.equal(f.wholeNumber(NaN), '0')
})

test('short numbers from 10,000', () => {
  assert.equal(f.shortNumber(9999), '9,999')
  assert.equal(f.shortNumber(12345), '12k')
  assert.equal(f.shortNumber(123456), '123k')
  assert.equal(f.shortNumber(999600), '1M')
  assert.equal(f.shortNumber(1234567), '1.2M')
  assert.equal(f.shortNumber(34e8), '3.4B')
  assert.equal(f.shortNumber(-25000), '-25k')
})

test('100 ideas #72: rows as tab-separated text', () => {
  assert.equal(f.toTsv([['Map', 'Runs'], ['Strand', 3], ['Bad\tname\n', 1]]), 'Map\tRuns\nStrand\t3\nBad name \t1')
})
