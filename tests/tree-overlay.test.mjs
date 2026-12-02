// Deathloom fork (2 Dec 2026): passive tree over the game: alignment maths and what is drawn
import test from 'node:test'
import assert from 'node:assert/strict'
const t = await import('./.build/tree-overlay.mjs')

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`)

test('two points give scale and offset; both land where clicked', () => {
  const v = t.solveTwoPoint([100, 200], [500, 400], [1100, 200], [700, 400])
  close(v.s, 0.2)
  const [ax, ay] = t.toScreen(v, 100, 200)
  const [bx, by] = t.toScreen(v, 1100, 200)
  close(ax, 500); close(ay, 400); close(bx, 700); close(by, 400)
  assert.equal(t.solveTwoPoint([0, 0], [10, 10], [0, 0], [50, 50]), null, 'same passive twice')
  assert.equal(t.solveTwoPoint([0, 0], [10, 10], [500, 0], [11, 10]), null, 'clicks too close')
})

test('zoom keeps the point under the pointer; pan and toTree undo toScreen', () => {
  const v = { s: 0.1, x: 30, y: -40 }
  const [tx, ty] = t.toTree(v, 400, 300)
  const z = t.zoomAt(v, 400, 300, 1.5)
  close(z.s, 0.15)
  const [sx, sy] = t.toScreen(z, tx, ty)
  close(sx, 400); close(sy, 300)
  const p = t.pan(v, 5, -7)
  assert.deepEqual([p.x, p.y, p.s], [35, -47, 0.1])
  assert.equal(t.zoomAt({ s: t.MAX_SCALE, x: 0, y: 0 }, 0, 0, 10).s, t.MAX_SCALE)
})

test('fit puts the passives in the middle of the screen', () => {
  const v = t.fitView([[-1000, -500], [1000, 500]], 1920, 1080)
  const [cx, cy] = t.toScreen(v, 0, 0)
  close(cx, 960); close(cy, 540)
  assert.ok(t.toScreen(v, 1000, 0)[0] <= 1920)
  assert.ok(t.validView(v))
  assert.ok(!t.validView({ s: 0, x: 1, y: 1 }))
  assert.ok(!t.validView({ s: 1, x: NaN, y: 1 }))
  assert.equal(t.viewKey('poe2', 1920.2, 1080), 'poe2:1920x1080')
  assert.equal(t.viewKey('poe1', 2560, 1440), 'poe1:2560x1440')
})

// node = [id, x, y, kind, group, orbit, name, ascendancy | false, stats]
const layout = {
  nodes: [
    [1, 0, 0, 5, 0, 0, 'Start', false, []],
    [2, 100, 0, 0, 0, 0, 'A', false, []],
    [3, 200, 0, 1, 0, 0, 'Notable', false, []],
    [4, 300, 0, 0, 0, 0, 'C', false, []],
    [5, 400, 0, 2, 0, 0, 'Key', false, []],
    [6, 9000, 9000, 1, 0, 0, 'Asc', 'Juggernaut', []]
  ],
  groups: {},
  links: [[1, 2], [2, 3], [3, 4], [4, 5]],
  orbitRadii: []
}

test('marks: next numbered, taken hidden unless asked, no class start or ascendancy', () => {
  const target = new Set([1, 2, 3, 4, 5, 6])
  const m = t.overlayMarks(layout, target, new Set([2]), [3, 4], false)
  assert.deepEqual(m.marks.map(x => [x.id, x.state, x.no]), [[3, 'next', 1], [4, 'next', 2], [5, 'todo', undefined]])
  assert.equal(m.todo, 3)
  // 1-2 touches the class start (not drawn), 2-3 has one to take
  assert.equal(m.links.length, 3)
  const all = t.overlayMarks(layout, target, new Set([2]), [], true)
  assert.ok(all.marks.some(x => x.id === 2 && x.state === 'have'))
  const v = { s: 1, x: 0, y: 0 }
  assert.equal(t.markAt(v, m.marks, 203, 2)?.id, 3)
  assert.equal(t.markAt(v, m.marks, 250, 50), null)
})
