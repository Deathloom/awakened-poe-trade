// Deathloom fork (Gerhard 4 Dec 2026): GGG tree exports -> tree view layouts
import test from 'node:test'
import assert from 'node:assert/strict'
const g = await import('./.build/ggg-tree.mjs')

const POE1 = {
  constants: { skillsPerOrbit: [1, 6, 16, 16, 40], orbitRadii: [0, 82, 162, 335, 493] },
  groups: { 1: { x: 100, y: 200 }, 2: { x: 0, y: 0, isProxy: true } },
  classes: [],
  nodes: {
    root: { group: 0, orbit: 0, orbitIndex: 0, out: ['10'] },
    10: { skill: 10, name: 'Start', classStartIndex: 0, group: 1, orbit: 0, orbitIndex: 0, out: ['11'], stats: [] },
    11: { skill: 11, name: 'A', group: 1, orbit: 2, orbitIndex: 4, out: ['12', '13', '14'], stats: ['+10 to Strength\n+5 to Dexterity'] },
    12: { skill: 12, name: 'B', isNotable: true, group: 1, orbit: 2, orbitIndex: 1, out: ['11'], stats: [] },
    13: { skill: 13, name: 'Proxy', group: 2, orbit: 0, orbitIndex: 0, out: [], stats: [] },
    14: { skill: 14, name: 'Asc', ascendancyName: 'Juggernaut', group: 1, orbit: 1, orbitIndex: 0, out: [], stats: [] },
    15: { skill: 15, name: 'Blight', isBlighted: true, group: 1, orbit: 1, orbitIndex: 1, out: [], stats: [] },
    16: { skill: 16, name: 'M', isMastery: true, group: 1, orbit: 1, orbitIndex: 2, out: ['12'], stats: [] }
  }
}

test('PoE1 passive tree: positions, kinds, left-out nodes, links', () => {
  const l = g.passiveLayout(POE1, 'poe1')
  assert.deepEqual(l.nodes.map(n => n[0]), [10, 11, 12, 14, 16])
  const a = l.nodes.find(n => n[0] === 11)
  // 16-node orbit, index 4 = 90 degrees
  assert.deepEqual(a.slice(1, 3), [100 + 162, 200])
  assert.deepEqual(a[8], ['+10 to Strength', '+5 to Dexterity'])
  assert.equal(l.nodes.find(n => n[0] === 12)[3], 1)
  assert.equal(l.nodes.find(n => n[0] === 10)[3], 5)
  assert.equal(l.nodes.find(n => n[0] === 14)[7], 'Juggernaut')
  // class start, mastery and cross-ascendancy links left out; each pair once
  assert.deepEqual(l.links, [[11, 12]])
  assert.deepEqual(l.groups, { 1: [100, 200] })
  assert.deepEqual(l.orbitRadii, [0, 82, 162, 335, 493])
})

test('PoE2 passive tree: x/y as given, ascendancy id -> name', () => {
  const l = g.passiveLayout({
    groups: { 3: { x: 5, y: 6 } },
    classes: [{ name: 'Witch', ascendancies: [{ id: 'Witch1', name: 'Infernalist' }] }],
    nodes: { 7: { skill: 7, name: 'N', group: 3, orbit: 9, orbitIndex: 0, x: 1.4, y: -2.6, ascendancyId: 'Witch1', out: [], stats: [] } }
  }, 'poe2')
  assert.deepEqual(l.nodes, [[7, 1, -3, 0, 3, 9, 'N', 'Infernalist', []]])
  assert.equal(l.orbitRadii.length, 10)
})

test('PoE2 passive tree: curved links keep their arc centre, once per pair', () => {
  const l = g.passiveLayout({
    groups: { 1: { x: 0, y: 0 } },
    nodes: {
      1: { skill: 1, group: 1, orbit: 2, x: 0, y: -100, out: ['2', '3'], connections: [{ to: '2', orbit: 3, orbitX: 50.4, orbitY: 80 }, { to: '3', orbit: 0, orbitX: 0, orbitY: 0 }] },
      2: { skill: 2, group: 1, orbit: 2, x: 100, y: 0, out: [], connections: [{ to: '1', orbit: -3, orbitX: 50.4, orbitY: 80 }] },
      3: { skill: 3, group: 1, orbit: 2, x: -100, y: 0, out: [] }
    }
  }, 'poe2')
  assert.deepEqual(l.arcs, [[1, 2, 50, 80]])
  assert.equal(l.game, 'poe2')
  assert.equal(g.passiveLayout(POE1, 'poe1').arcs, undefined)
})

test('atlas tree: starts, arcs, variants, points', () => {
  const l = g.atlasLayout({
    constants: { skillsPerOrbit: [1, 6], orbitRadii: [0, 82] },
    groups: { 1: { x: 0, y: 0 } },
    points: { totalPoints: 132 },
    nodes: {
      root: { out: ['1'] },
      1: { skill: 1, name: 'S', group: 1, orbit: 0, orbitIndex: 0, out: ['2'], stats: [] },
      2: { skill: 2, name: 'T', isNotable: true, group: 1, orbit: 1, orbitIndex: 0, out: ['3'], connections: [{ to: 3, orbit: 5, orbitX: 10.4, orbitY: 20 }], stats: [], variantEffects: [{ effect: 99, stats: ['x'] }] },
      3: { skill: 3, name: 'U', group: 1, orbit: 1, orbitIndex: 3, out: [], stats: [] }
    }
  }, 'v')
  assert.equal(l.nodes[0][3], 5)
  assert.deepEqual(l.links, [[1, 2]])
  assert.deepEqual(l.arcs, [[2, 3, 10, 20]])
  assert.deepEqual(l.variants, { 2: [[99, ['x']]] })
  assert.equal(l.points, 132)
})

test('rejects things that are not tree exports', () => {
  assert.throws(() => g.passiveLayout({}, 'poe1'))
  assert.throws(() => g.atlasLayout(null, 'v'))
})

test('coverage and PoB latest tree version', () => {
  const l = g.passiveLayout(POE1, 'poe1')
  assert.equal(g.layoutCovers(l, [11, 12], [70000]), true)
  assert.equal(g.layoutCovers(l, [11, 13]), false)
  assert.equal(g.latestPobTreeVersion('treeVersionList = { "3_29", "3_30_ruthless",\n "3_30" }\nlatestTreeVersion = x'), '3_30')
  assert.equal(g.latestPobTreeVersion('nothing'), null)
})

test('only data.json from GGG export repos', () => {
  for (const u of Object.values(g.GGG_TREE_URLS)) assert.match(u, /^https:\/\/raw\.githubusercontent\.com\/grindinggear\/[a-z0-9-]+-export\/master\/data\.json$/)
})

test('atlas tree art: GGG CDN sheets only, group art placed on used groups', () => {
  const sheet = (file, coords) => ({ 0.2972: { filename: `https://web.poecdn.com/image/passive-skill/${file}-2.webp?a1`, coords }, 0.3835: { filename: `https://web.poecdn.com/image/passive-skill/${file}-3.webp?b2`, coords } })
  const l = g.atlasLayout({
    constants: { skillsPerOrbit: [1], orbitRadii: [0] },
    min_x: -100, max_x: 100, min_y: -300, max_y: 100,
    groups: { 1: { x: 10, y: 20, background: { image: 'PSGroupBackground1', offsetX: 3, offsetY: -4 } }, 2: { x: 0, y: 0, background: { image: 'Nope' } }, 9: { x: 0, y: 0, background: { image: 'PSGroupBackground1' } } },
    sprites: {
      atlasBackground: sheet('atlas-background', { AtlasPassiveBackground: { x: 0, y: 0, w: 50, h: 50 } }),
      groupBackground: sheet('atlas-group-background', { PSGroupBackground1: { x: 1, y: 2, w: 30, h: 30 } })
    },
    nodes: {
      root: { out: ['1'] },
      1: { skill: 1, name: 'S', group: 1, orbit: 0, orbitIndex: 0, out: [], stats: [] },
      2: { skill: 2, name: 'T', group: 2, orbit: 0, orbitIndex: 0, out: [], stats: [] }
    }
  }, 'v')
  assert.equal(l.art.background.url, 'https://web.poecdn.com/image/passive-skill/atlas-background-3.webp?b2')
  assert.equal(l.art.background.zoom, 0.3835)
  assert.deepEqual(l.art.background.center, [0, -100])
  assert.equal(l.art.background.size, 400)
  assert.deepEqual(l.art.group.coords, { PSGroupBackground1: [1, 2, 30, 30] })
  assert.deepEqual(l.art.groups, [[13, 16, 'PSGroupBackground1']])

  const bad = g.atlasLayout({
    constants: { skillsPerOrbit: [1], orbitRadii: [0] },
    groups: { 1: { x: 0, y: 0 } },
    sprites: { atlasBackground: { 0.5: { filename: 'https://evil.example/x.webp', coords: { A: { x: 0, y: 0, w: 1, h: 1 } } } } },
    nodes: { root: { out: [] }, 1: { skill: 1, name: 'S', group: 1, orbit: 0, orbitIndex: 0, out: [], stats: [] } }
  }, 'v')
  assert.equal(bad.art, undefined)
})

test('art bytes must match the picture type', () => {
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])
  assert.ok(g.artBytesOk(webp, 'webp'))
  assert.ok(!g.artBytesOk(webp, 'png'))
  assert.ok(g.artBytesOk(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1]), 'png'))
  assert.ok(!g.artBytesOk(new TextEncoder().encode('<html>'), 'webp'))
})
