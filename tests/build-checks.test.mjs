// Deathloom fork (100 ideas #32–#35, #37, #39, #42, #43, #45): build checks.
import test from 'node:test'
import assert from 'node:assert/strict'

const b = await import('./.build/build-checks.mjs')

const base = {
  stats: { Life: 5200, EnergyShield: 300, FireResist: 75, ColdResist: 75, LightningResist: 70, FireResistOverCap: 30, ColdResistOverCap: 5, LightningResistOverCap: 0, HitChance: 84, ManaUnreserved: 40, ManaCost: 55, PhysicalMaximumHitTaken: 3500, FireMaximumHitTaken: 9000 },
  mainGems: ['Lightning Arrow'],
  gems: ['Lightning Arrow', 'Grace'],
  itemMods: [],
  className: 'Ranger',
  ascendancy: 'Deadeye',
  flasks: [{ name: 'Divine Life Flask', mods: ['Removes Bleeding when used'] }, { name: 'Quicksilver', mods: ['Immunity to Freeze and Chill during effect'] }],
  gemLevels: [{ name: 'Lightning Arrow', level: 20, quality: 20 }, { name: 'Grace', level: 18, quality: 0 }, { name: 'Enlighten', level: 3 }]
}

test('checks from the build file', () => {
  const c = Object.fromEntries(b.buildChecks(base, 'poe1', 'Deadeye').map(x => [x.id, x]))
  assert.equal(c.res.tone, 'bad'); assert.match(c.res.text, /Lightning under 75%/)
  assert.equal(c.hit.tone, 'warn'); assert.match(c.hit.text, /84%/)
  assert.equal(c.mana.tone, 'bad')
  assert.equal(c.maxhit.tone, 'warn'); assert.match(c.maxhit.text, /Weakest: Physical/)
  assert.equal(c.flasks.tone, 'warn'); assert.match(c.flasks.text, /ignite, curses/); assert.match(c.flasks.text, /of Dousing/)
  assert.equal(c.curse.tone, 'warn')
  assert.equal(c.gems.tone, 'warn'); assert.match(c.gems.text, /Grace 18\/0/); assert.doesNotMatch(c.gems.text, /Enlighten/)
  assert.equal(c.class, undefined, 'the class matches')
})

test('fine build: good lines; PoE2 skips mana and flasks; wrong class', () => {
  const good = { ...base, stats: { ...base.stats, LightningResist: 75, LightningResistOverCap: 20, HitChance: 96, ManaUnreserved: 200, PhysicalMaximumHitTaken: 8000 }, gems: [...base.gems, 'Conductivity'], flasks: [...base.flasks, { name: 'x', mods: ['Removes Burning', 'Removes Curses on use'] }], gemLevels: [{ name: 'Lightning Arrow', level: 20, quality: 20 }] }
  const c = b.buildChecks(good, 'poe1', 'deadeye')
  assert.ok(c.every(x => x.tone === 'good'), c.filter(x => x.tone !== 'good').map(x => x.id).join())
  assert.deepEqual(b.healthLine(c, good.stats), { tone: 'good', text: '5200 life · all checks fine' })
  const p2 = b.buildChecks(good, 'poe2', 'Witch')
  assert.ok(!p2.some(x => x.id === 'mana' || x.id === 'flasks'))
  assert.equal(p2.find(x => x.id === 'class').tone, 'bad')
  assert.equal(b.wrongBuild('', good), false, 'no class seen yet')
  const line = b.healthLine(b.buildChecks(base, 'poe1', 'Deadeye'), base.stats)
  assert.equal(line.tone, 'bad'); assert.match(line.text, /^5200 life · look at: resistances, mana/)
})

test('curse from item mods counts', () => {
  assert.ok(b.curseCheck({ gems: ['Cyclone'], itemMods: ['Curse Enemies with Vulnerability on Hit'] }))
  assert.ok(b.curseCheck({ gems: ['Frost Bomb', 'Elemental Weakness'], itemMods: [] }))
  assert.ok(!b.curseCheck({ gems: ['Cyclone'], itemMods: [] }))
})

test('100 ideas #46: PoE2 charms against freeze, stun and ignite', () => {
  assert.deepEqual(b.charmGaps(['Thawing Charm', 'Stone Charm']).map(g => g.label), ['ignite'])
  assert.deepEqual(b.charmGaps([]).map(g => g.charm), ['Thawing Charm', 'Stone Charm', 'Dousing Charm'])
  const c = b.buildChecks({ ...base, charms: ['Thawing Charm'] }, 'poe2', 'Deadeye').find(x => x.id === 'charms')
  assert.equal(c.tone, 'warn'); assert.match(c.text, /stun, ignite/)
  assert.equal(b.buildChecks({ ...base, charms: ['Thawing Charm', 'Stone Charm', 'Dousing Charm'] }, 'poe2', '').find(x => x.id === 'charms').tone, 'good')
  assert.equal(b.buildChecks({ ...base, charms: ['x'] }, 'poe1', '').find(x => x.id === 'charms'), undefined, 'PoE1 has no charms')
})
