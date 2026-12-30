// Deathloom fork (30 Dec 2026, idea D8): weapon DPS line to copy
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { weaponDps, weaponDpsText } = await import('./.build/weapon-dps.mjs')

test('DPS from average hit and attacks per second; only the kinds the weapon has', () => {
  const d = weaponDps({ phys: 150, ele: 50, aps: 1.5 })
  assert.deepEqual(d, { pdps: 225, edps: 75, cdps: 0, total: 300 })
  assert.equal(weaponDpsText('Jewelled Foil', d), 'Jewelled Foil: 300 DPS, 225 pDPS, 75 eDPS')
  assert.equal(weaponDpsText('Bow', weaponDps({ phys: 1000, chaos: 200, aps: 1.4 })), 'Bow: 1,680 DPS, 1,400 pDPS, 280 chaos DPS')
  assert.equal(weaponDps({ phys: 10 }), null)
  assert.equal(weaponDps({ aps: 1.2 }), null)
})
