// Deathloom fork (B1): build card image data (stats, gear, tree dots).
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/build-card.mjs')

test('build card: stats picked, formatted, zeros dropped except resistances', () => {
  const s = m.cardStats({ CombinedDPS: 1534567.4, Life: 5234, EnergyShield: 0, Spirit: 100, FireResist: 75, ChaosResist: 0, BlockChance: 0 })
  assert.deepEqual(s, [
    { label: 'DPS', value: '1.53M' },
    { label: 'Life', value: '5,234' },
    { label: 'Spirit', value: '100' },
    { label: 'Fire res', value: '75%' },
    { label: 'Chaos res', value: '0%' }
  ])
  assert.equal(m.formatStat(25400), '25.4k')
  assert.equal(m.formatStat(2.5e9), '2.50B')
})

test('build card: worn gear in slot order, names by rarity', () => {
  const g = m.cardGear([
    { slot: 'Flask 1', rarity: 'Magic', name: 'x', base: 'Divine Life Flask', mods: [] },
    { slot: 'Boots', rarity: 'Rare', name: 'Doom Stride', base: 'Two-Toned Boots', mods: [] },
    { slot: 'Weapon 1', rarity: 'Unique', name: 'Starforge', base: 'Infernal Sword', mods: [] },
    { slot: 'Ring 1', rarity: 'Magic', name: 'Sapphire Ring of the Fox', base: 'Sapphire Ring', mods: [] }
  ])
  assert.deepEqual(g.map(x => x.slot), ['Weapon 1', 'Boots', 'Ring 1'])
  assert.deepEqual(g.map(x => x.name), ['Starforge', 'Doom Stride', 'Sapphire Ring'])
  assert.equal(g[0].rarity, 'UNIQUE')
  assert.equal(m.rarityColor('UNIQUE'), '#d08a4a')
})

test('build card: tree dots fit the box, other ascendancies left out', () => {
  const layout = {
    nodes: [
      [1, -100, -100, 0, 0, 0, 'a', false, []],
      [2, 100, 100, 1, 0, 0, 'b', false, []],
      [3, 0, 0, 0, 0, 0, 'asc', 'Necromancer', []],
      [4, 5000, 5000, 0, 0, 0, 'other asc', 'Juggernaut', []],
      [5, 0, 50, 3, 0, 0, 'class start', false, []]
    ],
    groups: {},
    links: [],
    orbitRadii: []
  }
  const d = m.treeDots(layout, [2, 3], 'Necromancer', 100)
  assert.equal(d.length, 3)
  for (const p of d) { assert.ok(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100) }
  assert.deepEqual(d.map(p => p.on), [false, true, true])
  assert.equal(d[1].big, true)
  assert.equal(m.cardSubtitle({ level: 90, ascendancy: 'Necromancer', mainSkill: 'Raise Spectre', stats: {}, groups: [], items: [], tree: { nodes: [], masteries: {} } }),
    'Level 90 · Necromancer · Raise Spectre')
})
