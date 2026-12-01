// Deathloom fork (Gerhard 1 Dec): jewels in the tree's sockets, for the tree map.
import test from 'node:test'
import assert from 'node:assert/strict'
const { treeJewels } = await import('./.build/build-xml.mjs')

const XML = `<PathOfBuilding>
<Build level="90" className="Witch"/>
<Tree activeSpec="1">
  <Spec title="Early" nodes="1,2,26725">
    <Sockets><Socket nodeId="26725" itemId="1"/></Sockets>
  </Spec>
  <Spec title="Final" nodes="1,2,3,4,26725,61419">
    <Sockets>
      <Socket nodeId="26725" itemId="1"/>
      <Socket nodeId="61419" itemId="2"/>
      <Socket nodeId="33631" itemId="3"/>
      <Socket nodeId="65537" itemId="4"/>
      <Socket nodeId="7960" itemId="0"/>
    </Sockets>
  </Spec>
</Tree>
<Items activeItemSet="1">
  <Item id="1">
Rarity: UNIQUE
Watcher's Eye
Prismatic Jewel
{range:0.5}+5% to maximum Energy Shield
<ModRange range="0.5" id="1"/>
  </Item>
  <Item id="2">
Rarity: RARE
Storm Bloom
Large Cluster Jewel
Adds 8 Passive Skills
  </Item>
  <Item id="3">
Rarity: MAGIC
Lucky Cobalt Jewel
  </Item>
  <Item id="4">
Rarity: RARE
Doom Spark
Cobalt Jewel
+10% to Cold Resistance
  </Item>
</Items>
</PathOfBuilding>`

test('tree jewels: spec matching the map, cluster flag, untaken sockets left out', () => {
  const j = treeJewels(XML, [1, 2, 3, 4, 26725, 61419])
  assert.deepEqual(j.map(x => x.node), [26725, 61419, 65537])
  assert.equal(j[0].name, "Watcher's Eye"); assert.equal(j[0].rarity, 'Unique'); assert.equal(j[0].cluster, false)
  assert.deepEqual(j[0].mods, ['+5% to maximum Energy Shield'])
  assert.equal(j[1].cluster, true); assert.equal(j[1].base, 'Large Cluster Jewel')
  assert.equal(j[2].name, 'Doom Spark')
})

test('tree jewels: active spec without ids, nothing for odd files', () => {
  assert.deepEqual(treeJewels(XML).map(x => x.node), [26725])
  assert.deepEqual(treeJewels('<PathOfBuilding2></PathOfBuilding2>'), [])
})
