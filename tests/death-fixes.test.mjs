// Deathloom fork (backlog #17): the death recap's fix list.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/death-fixes.mjs')
const good = { FireResist: 75, ColdResist: 75, LightningResist: 76, ChaosResist: 10, PhysicalMaximumHitTaken: 9000, FireMaximumHitTaken: 12000, ColdMaximumHitTaken: 12000, LightningMaximumHitTaken: 12000, ChaosMaximumHitTaken: 8000 }

test('no stats or nothing wrong: no fixes', () => {
  assert.deepEqual(m.deathFixes(null, 'poe1', [], true), [])
  assert.deepEqual(m.deathFixes(good, 'poe1', [], true), [])
})

test('uncapped resistance first, biggest gap first', () => {
  const r = m.deathFixes({ ...good, FireResist: 60, ColdResist: 40, ChaosResist: -30 }, 'poe1', [], true)
  assert.deepEqual(r.map(f => f.gap), ['Cold resistance 40%', 'Fire resistance 60%', 'Chaos resistance -30%'])
  assert.match(r[0].fix, /\+35% to reach 75%/)
  assert.match(r[0].fix, /Sapphire Flask/)
  assert.equal(r[0].fromMap, false)
})

test("the checked map's mods move the matching gap to the top", () => {
  const r = m.deathFixes({ ...good, FireResist: 70, ColdResist: 40, ChaosResist: -20 }, 'poe1', ['Monsters deal 90% extra Physical Damage as Fire'], true)
  assert.equal(r[0].gap, 'Fire resistance 70%')
  assert.equal(r[0].fromMap, true)
  const c = m.deathFixes({ ...good, ColdResist: 40, ChaosResist: -20 }, 'poe1', ['Monsters Poison on Hit'], true)
  assert.equal(c[0].gap, 'Chaos resistance -20%')
})

test('smallest max hit only in maps, with the per-game bar', () => {
  const s = { ...good, ColdMaximumHitTaken: 3200 }
  const r = m.deathFixes(s, 'poe1', [], true)
  assert.equal(r.length, 1)
  assert.equal(r[0].gap, 'Biggest cold hit you survive: 3.2k')
  assert.match(r[0].fix, /5k\+ in maps/)
  assert.deepEqual(m.deathFixes(s, 'poe1', [], false), [])
  assert.match(m.deathFixes({ ...good, PhysicalMaximumHitTaken: 3000 }, 'poe2', [], true)[0].fix, /4k\+ in maps/)
})

test('PoE2 wording: no PoE1 flasks or bench', () => {
  const r = m.deathFixes({ ...good, FireResist: 50, ChaosResist: -10 }, 'poe2', [], true)
  for (const f of r) assert.doesNotMatch(f.fix, /Flask|bench/)
  assert.match(r[0].fix, /fire resistance charm/)
})

test('at most three, odd values ignored', () => {
  const r = m.deathFixes({ FireResist: 10, ColdResist: 20, LightningResist: 30, ChaosResist: -60, PhysicalMaximumHitTaken: 100, FireResistX: 'x' }, 'poe1', [], true)
  assert.equal(r.length, 3)
  assert.deepEqual(m.deathFixes({ FireResist: NaN, ChaosResist: 'x' }, 'poe1', [], true), [])
})

test('map mods: only damage you take counts', () => {
  const t = (s) => [...m.mapTypes([s])].sort()
  assert.deepEqual(t('Monsters deal 90% extra Physical Damage as Fire'), ['Fire'])
  assert.deepEqual(t('Monsters cannot be Shocked'), [])
  assert.deepEqual(t('Monsters have +40% Elemental Resistances'), [])
  assert.deepEqual(t('Monsters reflect 18% of Elemental Damage'), [])
  assert.deepEqual(t('Players have -10% to all maximum Resistances'), ['Elemental'])
  assert.deepEqual(t('Monsters Poison on Hit'), ['Chaos'])
  assert.deepEqual(t('Monsters inflict Bleeding on Hit'), ['Physical'])
  const r = m.deathFixes({ ...good, LightningResist: 70 }, 'poe1', ['Monsters cannot be Shocked'], true)
  assert.equal(r[0].fromMap, false)
})

test('values just under a bar never read as the bar', () => {
  assert.equal(m.deathFixes({ ...good, FireResist: 74.6 }, 'poe1', [], true)[0].gap, 'Fire resistance 74%')
  assert.equal(m.deathFixes({ ...good, ChaosResist: -0.4 }, 'poe1', [], true)[0].gap, 'Chaos resistance -1%')
  assert.equal(m.deathFixes({ ...good, ColdMaximumHitTaken: 4990 }, 'poe1', [], true)[0].gap, 'Biggest cold hit you survive: 4.9k')
})
