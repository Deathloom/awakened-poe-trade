// Deathloom fork (backlog #33): PoE2 crafting simulator.
import test from 'node:test'
import assert from 'node:assert/strict'
const { simulate2, costPerHit2, usesPerBase, currencyName, boneName } = await import('./.build/craft-sim-poe2.mjs')

// a seeded random so the numbers don't wobble
function rng (seed = 7) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}
const mod = (id, type, group, level = 1) => ({ id, type, group, level, weight: 1 })
const mods = [
  mod('Life1', 'Prefix', 'Life', 1), mod('Life2', 'Prefix', 'Life', 40), mod('Life3', 'Prefix', 'Life', 60),
  mod('Armour1', 'Prefix', 'Armour'), mod('Spirit1', 'Prefix', 'Spirit'), mod('Mana1', 'Prefix', 'Mana'),
  mod('Fire1', 'Suffix', 'Fire'), mod('Cold1', 'Suffix', 'Cold'), mod('Light1', 'Suffix', 'Light'),
  mod('Str1', 'Suffix', 'Str'), mod('Dex1', 'Suffix', 'Dex')
]
const desecrated = [mod('AbyssA', 'Suffix', 'AbyssA', 65), mod('AbyssB', 'Suffix', 'AbyssB', 30), mod('AbyssC', 'Prefix', 'AbyssC', 65), mod('AbyssD', 'Suffix', 'AbyssD', 65)]
const pool = { mods, desecrated, maxAffixes: 3, ilvl: 82, bone: 'Rib' }
const want = (group, ids) => ({ group, ids })

test('craft poe2: names of graded currency and bones', () => {
  assert.equal(currencyName('Exalted Orb', 'normal'), 'Exalted Orb')
  assert.equal(currencyName('Exalted Orb', 'greater'), 'Greater Exalted Orb')
  assert.equal(currencyName('Orb of Transmutation', 'perfect'), 'Perfect Orb of Transmutation')
  assert.equal(boneName('Ancient', 'Rib'), 'Ancient Rib')
})

test('craft poe2: impossible asks are explained', () => {
  const o = { method: 'exalt', trials: 10, random: rng() }
  assert.match(simulate2(pool, [], o).impossible, /at least one/)
  assert.match(simulate2(pool, [want('AbyssA', ['AbyssA']), want('AbyssD', ['AbyssD'])], { ...o, bone: { tier: 'Preserved' } }).impossible, /one desecrated/)
  assert.match(simulate2(pool, [want('AbyssA', ['AbyssA'])], { ...o, method: 'chaos' }).impossible, /Abyssal bone/)
  assert.match(simulate2(pool, [want('AbyssA', ['AbyssA'])], { ...o, bone: { tier: 'Gnawed' } }).impossible, /item level 64/)
  assert.match(simulate2(pool, [want('AbyssB', ['AbyssB'])], { ...o, bone: { tier: 'Ancient' } }).impossible, /level 40/)
  assert.match(simulate2(pool, [want('Fire', ['Fire1'])], { ...o, method: 'essence' }).impossible, /Pick an essence/)
  const four = ['Fire', 'Cold', 'Light', 'Str'].map(g => want(g, [g + '1']))
  assert.match(simulate2(pool, four, o).impossible, /3 prefixes and 3 suffixes/)
})

test('craft poe2: one suffix of five lands when it is among the three suffixes; omens save Exalts', () => {
  const r = simulate2(pool, [want('Fire', ['Fire1'])], { method: 'exalt', trials: 6000, random: rng() })
  // equal weights: Fire is one of five suffixes and three fit, so about 3 in 5
  assert.ok(r.chance > 0.55 && r.chance < 0.65, `chance ${r.chance}`)
  assert.ok(r.used.base === 6000 && r.used['Orb of Transmutation'] === 6000 && r.used['Regal Orb'] > 0)
  const two = [want('Fire', ['Fire1']), want('Cold', ['Cold1'])]
  const plain = simulate2(pool, two, { method: 'exalt', trials: 6000, random: rng(3) })
  const omen = simulate2(pool, two, { method: 'exalt', trials: 6000, omens: true, random: rng(3) })
  assert.ok(Math.abs(omen.chance - plain.chance) < 0.05, `omen ${omen.chance} vs plain ${plain.chance}`)
  assert.ok(omen.used['Exalted Orb'] < plain.used['Exalted Orb'], 'omens spend fewer Exalted Orbs')
  assert.ok(omen.used['Omen of Dextral Exaltation'] > 0 && !omen.used['Omen of Sinistral Exaltation'])
})

test('craft poe2: Perfect currency skips low tiers; essences give their mod', () => {
  const top = [want('Life', ['Life3'])]
  const normal = simulate2(pool, top, { method: 'exalt', trials: 4000, random: rng(5) })
  const perfect = simulate2(pool, top, { method: 'exalt', tier: 'perfect', trials: 4000, random: rng(5) })
  assert.ok(perfect.chance > normal.chance, `perfect ${perfect.chance} vs normal ${normal.chance}`)
  assert.ok(perfect.used['Perfect Regal Orb'] > 0 && perfect.used['Perfect Orb of Transmutation'] === 4000)
  const ess = { name: 'Essence of the Body', modId: 'EssLife', type: 'Prefix', group: 'Life', perfect: false }
  const r = simulate2(pool, [want('Life', ['Life1', 'Life2', 'Life3'])], { method: 'essence', essence: ess, trials: 2000, random: rng() })
  assert.ok(r.chance > 0.95, `essence chance ${r.chance}`)
  assert.equal(r.used['Essence of the Body'] > 0, true)
  // a mod only the essence gives: always there after a Perfect essence on the rare
  const only = { name: 'Perfect Essence of Haste', modId: 'EssHaste', type: 'Suffix', group: 'Haste', perfect: true }
  const perf = simulate2(pool, [want('Haste', [])], { method: 'essence', essence: only, trials: 2000, random: rng() })
  assert.ok(perf.chance === 1 && perf.used['Regal Orb'] > 0 && perf.used['Perfect Essence of Haste'] > 0, `perfect essence ${perf.chance}`)
  // the essence's group already on the item: it can't be added there
  const clash = simulate2(pool, [want('Life', ['Life3'])], { method: 'essence', essence: { ...ess, name: 'Perfect Essence of the Body', perfect: true }, trials: 2000, random: rng() })
  assert.ok(clash.chance < 0.9, `clash ${clash.chance}`)
})

test('craft poe2: desecration picks the wanted mod from three; echoes and necromancy help', () => {
  const w = [want('AbyssA', ['AbyssA'])]
  const r = simulate2(pool, w, { method: 'exalt', bone: { tier: 'Preserved', omens: true, echoes: false }, trials: 4000, random: rng() })
  // suffix only (necromancy): A, B and D are the three choices, so always offered
  assert.ok(r.chance > 0.95, `necro ${r.chance}`)
  assert.ok(r.used['Preserved Rib'] > 0 && r.used['Omen of Dextral Necromancy'] > 0)
  const plain = simulate2(pool, w, { method: 'exalt', bone: { tier: 'Preserved', omens: false, echoes: false }, trials: 4000, random: rng(9) })
  const echo = simulate2(pool, w, { method: 'exalt', bone: { tier: 'Preserved', omens: false, echoes: true }, trials: 4000, random: rng(9) })
  assert.ok(plain.chance < 0.95 && echo.chance > plain.chance, `plain ${plain.chance} echo ${echo.chance}`)
})

test('craft poe2: Chaos route and costs', () => {
  const r = simulate2(pool, [want('Fire', ['Fire1']), want('Life', ['Life1', 'Life2', 'Life3'])], { method: 'chaos', chaosPerBase: 40, trials: 3000, random: rng() })
  assert.ok(r.chance > 0.5 && r.used['Orb of Alchemy'] === 3000 && r.used['Chaos Orb'] > 0)
  const prices = { 'Orb of Alchemy': 0.5, 'Chaos Orb': 0.2 }
  const c = costPerHit2(r, n => prices[n], 2)
  assert.ok(c.cost > 0 && !c.missing.length)
  assert.deepEqual(costPerHit2(r, () => undefined).missing.sort(), ['Chaos Orb', 'Orb of Alchemy'])
  assert.equal(costPerHit2(simulate2(pool, [want('Fire', ['Fire1'])], { method: 'exalt', trials: 50, random: rng() }), () => undefined).missing.includes('Exalted Orb'), false)
  assert.equal(usesPerBase(r)[0].name, 'Chaos Orb')
})
