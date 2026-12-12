// Deathloom fork (backlog #42): session text for Discord.
import test from 'node:test'
import assert from 'node:assert/strict'

const { sessionShareText } = await import('./.build/session-share.mjs')
const T = new Date(2026, 11, 11, 19, 2).getTime()
const money = (c) => `${Math.round(c)}c`
const dur = (ms) => `${Math.round(ms / 60000)}m`
const summary = (over = {}) => ({
  start: T, end: T + 158 * 60000, maps: 14, mapMs: 14 * 6 * 60000, deaths: 2, trades: 3, loot: 1400, cost: 140,
  levels: [{ char: 'Zap_Lord', from: 85, to: 87 }], topZone: { name: 'Strand', ms: 40 * 60000 }, mechanics: [['Breach', 5]], ...over
})

test('PoE1: all lines, plain names', () => {
  const t = sessionShareText({ summary: summary(), game: 'poe1', money, dur, maps: [{ name: 'Strand', loot: 300 }, { name: 'Dunes', loot: 80 }], drops: { 'Divine Orb': 2, '@everyone': 1 } })
  const lines = t.split('\n')
  assert.match(lines[0], /^\*\*Orbhoarder session\*\* \(PoE1\): .* 19:02–21:40 \(158m\)$/)
  assert.equal(lines[1], 'Maps: 14 (avg 6m), Deaths: 2, Trades: 3')
  assert.equal(lines[2], 'Profit: 1260c, 900c/h (loot 1400c, costs 140c)')
  assert.equal(lines[3], 'Best map: Strand (300c)')
  assert.equal(lines[4], 'Levels: Zap\\_Lord 85 → 87')
  assert.match(lines[5], /^Drops: Divine Orb ×2, @​everyone ×1$/)
  assert.ok(t.includes('Most time: Strand (40m)'))
  assert.ok(t.includes('Content: Breach ×5'))
})

test('PoE2 words, no loot, names left out', () => {
  const t = sessionShareText({ summary: summary({ loot: 0, cost: 0, trades: 0, mechanics: [], topZone: undefined }), game: 'poe2', money, dur, names: false })
  assert.match(t, /\(PoE2\)/)
  assert.match(t, /^Waystones: 14 \(avg 6m\), Deaths: 2$/m)
  assert.doesNotMatch(t, /Profit|Trades|Zap/)
  assert.match(t, /Levels: 85 → 87/)
})

test('long text is cut for Discord', () => {
  const drops = Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['x'.repeat(79) + i, 1]))
  const t = sessionShareText({ summary: summary({ levels: Array.from({ length: 40 }, (_, i) => ({ char: 'c'.repeat(30) + i, from: 1, to: 2 })) }), game: 'poe1', money, dur, drops })
  assert.ok(t.length <= 1900)
})
