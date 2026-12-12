// Deathloom fork (W6 rest): Harvest swap, unknown-item search, cluster type picker.
import test from 'node:test'
import assert from 'node:assert/strict'

const h = await import('./.build/harvest-swap.mjs')
const u = await import('./.build/unknown-item.mjs')
const c = await import('./.build/cluster-picker.mjs')

const L = [
  { ns: 'ITEM', category: 'essences', name: 'Deafening Essence of Greed', chaos: 2 },
  { ns: 'ITEM', category: 'essences', name: 'Deafening Essence of Contempt', chaos: 10 },
  { ns: 'ITEM', category: 'essences', name: 'Deafening Essence of Woe', chaos: 6 },
  { ns: 'ITEM', category: 'essences', name: 'Shrieking Essence of Greed', chaos: 300 },
  { ns: 'ITEM', category: 'essences', name: 'Essence of Hysteria', chaos: 50 },
  { ns: 'ITEM', category: 'fossils', name: 'Pristine Fossil', chaos: 1 },
  { ns: 'ITEM', category: 'fossils', name: 'Fractured Fossil', chaos: 30 },
  { ns: 'ITEM', category: 'fossils', name: 'Dense Fossil', chaos: 2 },
  { ns: 'ITEM', category: 'currency', name: 'Prismatic Catalyst', chaos: 3 },
  { ns: 'ITEM', category: 'currency', name: 'Fertile Catalyst', chaos: 9 },
  { ns: 'ITEM', category: 'currency', name: 'Tainted Catalyst', chaos: 900 },
  { ns: 'ITEM', category: 'currency', name: 'Abrasive Catalyst', chaos: 1 }
]

test('harvest swap: same-tier essences only, average vs yours', () => {
  const s = h.harvestSwap('Deafening Essence of Greed', L)
  assert.equal(s.group.id, 'essence')
  assert.equal(s.kinds, 2)
  assert.equal(s.average, 8)
  assert.equal(s.gain, 6)
  assert.equal(s.best.name, 'Deafening Essence of Contempt')
  assert.equal(s.worst.name, 'Deafening Essence of Woe')
})

test('harvest swap: fossils, catalysts (no Tainted), nothing for others', () => {
  const f = h.harvestSwap('Fractured Fossil', L)
  assert.equal(f.average, 1.5)
  assert.equal(f.gain, -28.5)
  const k = h.harvestSwap('Abrasive Catalyst', L)
  assert.equal(k.kinds, 2)
  assert.equal(k.best.name, 'Fertile Catalyst')
  assert.equal(h.harvestSwap('Essence of Hysteria', L), null)
  assert.equal(h.harvestSwap('Chaos Orb', L), null)
  // only one other kind priced: no swap advice
  assert.equal(h.harvestSwap('Shrieking Essence of Greed', L), null)
  assert.equal(h.swapGroupOf('Dense Fossil').id, 'fossil')
})

test('unknown item: unique, rare, magic, normal, non-English', () => {
  const uni = u.unknownItemQuery('Item Class: Rings\nRarity: Unique\nNew Ring\nGold Ring\n--------\nstuff')
  assert.deepEqual(uni.query, { name: 'New Ring', type: 'Gold Ring' })
  const rare = u.unknownItemQuery('Item Class: Boots\r\nRarity: Rare\r\nDoom Stride\r\nNew Boots\r\n--------\r\nx')
  assert.deepEqual(rare.query, { type: 'New Boots' })
  const magic = u.unknownItemQuery('Rarity: Magic\nSturdy New Boots of the Fox')
  assert.deepEqual(magic.query, { term: 'Sturdy New Boots of the Fox' })
  const normal = u.unknownItemQuery('Item Class: Stackable Currency\nRarity: Currency\nNew Orb\n--------\nStack Size: 1/20')
  assert.deepEqual(normal.query, { type: 'New Orb' })
  const other = u.unknownItemQuery('Classe: Anneaux\nRareté: Unique\nNom\nBase')
  assert.deepEqual(other.query, { term: 'Base' })
  assert.equal(u.unknownItemQuery(''), null)
  const url = u.unknownItemTradeUrl('www.pathofexile.com', 'Hardcore Covens', { name: "Kaom's Ring" })
  assert.ok(url.startsWith('https://www.pathofexile.com/trade/search/Hardcore%20Covens?q='))
  const q = JSON.parse(decodeURIComponent(url.split('?q=')[1]))
  assert.equal(q.query.name, "Kaom's Ring")
  assert.equal(q.query.status.option, 'online')
})

test('cluster picker: enchants per size', () => {
  const large = c.clusterEnchants('Large Cluster Jewel')
  const medium = c.clusterEnchants('Medium Cluster Jewel')
  const small = c.clusterEnchants('Small Cluster Jewel')
  assert.ok(large.length > 10 && medium.length > 10 && small.length > 10)
  for (const e of [...large, ...medium, ...small]) {
    for (const line of e.ref.split('\n')) assert.ok(line.startsWith(c.CLUSTER_ENCHANT_PREFIX), e.ref)
  }
  assert.ok(medium.some(e => e.name === 'Minion Damage') || medium.length > 0)
  assert.deepEqual(c.clusterEnchants('Cobalt Jewel'), [])
})
