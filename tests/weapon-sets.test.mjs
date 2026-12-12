// Deathloom fork (backlog #36): PoE2 weapon-set point splits on the tree map.
import test from 'node:test'
import assert from 'node:assert/strict'
const { treeWeaponSets } = await import('./.build/build-xml.mjs')
const { weaponSetSplit } = await import('./.build/weapon-sets.mjs')

const XML = `<PathOfBuilding2>
<Tree activeSpec="2">
  <Spec title="Early" nodes="1,2,3"/>
  <Spec title="Endgame" nodes="1,2,3,4,5,6,7,8">
    <WeaponSet1 nodes="4,5,99"/>
    <WeaponSet2 nodes="6,5"/>
    <Sockets/>
  </Spec>
</Tree>
</PathOfBuilding2>`

test('weapon sets: read from the shown tree, untaken ids and doubles dropped', () => {
  assert.deepEqual(treeWeaponSets(XML), { set1: [4, 5], set2: [6] })
  // the loadout PoB shows decides the tree: the early one has none
  assert.deepEqual(treeWeaponSets(XML, [1, 2, 3]), { set1: [], set2: [] })
  assert.deepEqual(treeWeaponSets('<PathOfBuilding/>'), { set1: [], set2: [] })
})

test('weapon sets: split counts and per-node set', () => {
  const s = weaponSetSplit({ points: 8, weaponSets: { set1: [4, 5], set2: [6] } })
  assert.equal(s.set1, 2)
  assert.equal(s.set2, 1)
  assert.equal(s.both, 5)
  assert.equal(s.of.get(6), 2)
  assert.equal(s.of.get(1), undefined)
  assert.equal(weaponSetSplit({ points: 8 }), null)
  assert.equal(weaponSetSplit({ points: 8, weaponSets: { set1: [], set2: [] } }), null)
  assert.equal(weaponSetSplit(null), null)
})
