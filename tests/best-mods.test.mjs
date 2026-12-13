// Deathloom fork (backlog #19): best mod per slot
import test from 'node:test'
import assert from 'node:assert/strict'
const bm = await import('./.build/best-mods.mjs')

test('maxRoll', () => {
  assert.equal(bm.maxRoll('+(80-89) to maximum Life'), '+89 to maximum Life')
  assert.equal(bm.maxRoll('Adds (3-5) to (8-10) Fire Damage'), 'Adds 5 to 10 Fire Damage')
  assert.equal(bm.maxRoll('(-10--5)% to Cold Resistance'), '-10% to Cold Resistance')
  assert.equal(bm.maxRoll('+(0.3-0.5)% to Critical Strike Chance'), '+0.5% to Critical Strike Chance')
})

test('modCandidates: top tier per group, skips what the item has, common first, capped', () => {
  const pool = [
    { id: 'Life1', type: 'Prefix', group: 'Life', level: 1, weight: 1000, text: ['+(3-9) to maximum Life'] },
    { id: 'Life8', type: 'Prefix', group: 'Life', level: 82, weight: 500, text: ['+(80-89) to maximum Life'] },
    { id: 'Fire1', type: 'Suffix', group: 'FireRes', level: 1, weight: 1000, text: ['+(6-11)% to Fire Resistance'] },
    { id: 'Crit', type: 'Suffix', group: 'Crit', level: 20, weight: 200, text: ['+(10-14)% to Global Critical Strike Multiplier'] },
    { id: 'Zero', type: 'Suffix', group: 'Z', level: 1, weight: 0, text: ['nothing'] }
  ]
  const c = bm.modCandidates(pool, ['+45% to Fire Resistance'])
  assert.deepEqual(c.map(x => x.id), ['Life8', 'Crit'])
  assert.deepEqual(c[0].lines, ['+89 to maximum Life'])
  assert.equal(bm.modCandidates(pool, [], 1).length, 1)
})

test('withMod: after the last explicit line, else at the end', () => {
  const text = 'Rarity: Rare\nDoom Loop\nRuby Ring\n--------\nItem Level: 84\n--------\n+29% to Fire Resistance (implicit)\n--------\n+68 to maximum Life\n+41% to Cold Resistance\n--------\nCorrupted'
  assert.equal(bm.withMod(text, '+41% to Cold Resistance', ['+89 to maximum Mana']),
    text.replace('+41% to Cold Resistance\n', '+41% to Cold Resistance\n+89 to maximum Mana\n'))
  assert.ok(bm.withMod(text, 'not there', ['X']).endsWith('Corrupted\nX'))
  assert.ok(bm.withMod('a\r\nb', undefined, ['X']) === 'a\nb\nX')
})

test('rankModGains', () => {
  const g = (id, score) => ({ candidate: { id, group: id, type: 'Prefix', lines: [] }, dpsPct: score, ehpPct: 0, score })
  const r = bm.rankModGains([g('a', 1), g('b', 0), g('c', 5), g('d', 0.01)])
  assert.deepEqual(r.helps.map(x => x.candidate.id), ['c', 'a'])
  assert.equal(r.none, 2)
})
