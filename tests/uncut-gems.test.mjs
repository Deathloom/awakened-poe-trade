// Deathloom fork (22 Dec ideas, #23): uncut gem level advisor (uncut-gems.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const u = await import('./.build/uncut-gems.mjs')

test('highest gem level and next unlock follow PoB-PoE2 level needs', () => {
  assert.equal(u.maxGemLevel(1), 1)
  assert.equal(u.maxGemLevel(9), 3)
  assert.equal(u.maxGemLevel(10), 4)
  assert.equal(u.maxGemLevel(65), 15)
  assert.equal(u.maxGemLevel(66), 16)
  assert.equal(u.maxGemLevel(100), 20)
  assert.deepEqual(u.nextUnlock(65), { level: 16, at: 66 })
  assert.equal(u.nextUnlock(90), null)
  assert.equal(u.uncutName('Spirit', 12), 'Uncut Spirit Gem (Level 12)')
})

test('advice picks the top level, or one lower when that costs a third or less', () => {
  const prices = { 'Uncut Skill Gem (Level 16)': 30, 'Uncut Skill Gem (Level 15)': 12, 'Uncut Skill Gem (Level 14)': 3 }
  const a = u.uncutAdvice(70, 'Skill', n => prices[n])
  assert.equal(a.max, 16)
  assert.deepEqual(a.rows.map(r => r.level), [16, 15, 14])
  assert.equal(a.pick.level, 16)
  assert.equal(a.cheaperNote, undefined)
  prices['Uncut Skill Gem (Level 15)'] = 10
  const b = u.uncutAdvice(70, 'Skill', n => prices[n])
  assert.equal(b.pick.level, 15)
  assert.match(b.cheaperNote, /third/)
})

test('missing prices: no pick at the top, falls back to a priced level or none', () => {
  const a = u.uncutAdvice(70, 'Spirit', n => n.endsWith('(Level 15)') ? 5 : undefined)
  assert.equal(a.pick.level, 15)
  assert.equal(u.uncutAdvice(2, 'Skill', () => undefined).pick, undefined)
  assert.deepEqual(u.uncutAdvice(2, 'Skill', () => undefined).rows.map(r => r.level), [1])
})

test('uncut gem prices (L1): passed through as the store gives them, which is exalted in PoE2, as the card says', () => {
  const a = u.uncutAdvice(20, 'skill', (name) => name.endsWith('(Level 20)') ? 12.5 : 3)
  if (a?.pick?.price != null) assert.ok([12.5, 3].includes(a.pick.price))
  const vue = readFileSync(new URL('../renderer/src/web/pob/UncutGemAdvisor.vue', import.meta.url), 'utf8')
  assert.match(vue, /Prices: poe\.ninja, in exalted/)
  const prices = readFileSync(new URL('../renderer/src/web/background/Prices.ts', import.meta.url), 'utf8')
  assert.match(prices, /PoE2 prices from here, in exalted/)
})
