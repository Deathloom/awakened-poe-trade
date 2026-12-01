// Deathloom fork (Gerhard 1 Dec 2026): our own drawn tree backdrop for the
// passive tree and atlas tree maps. No GGG art (project rule): a soft vignette
// and a faint disc behind each node group, like the shape of the real tree.

// [id, x, y, kind, group, orbit, ...]
type TreeNode = readonly [number, number, number, number, number, number, ...unknown[]]

const discCache = new WeakMap<object, Array<[number, number, number]>>()

// one disc per group: centre and the farthest node of the group (+ margin)
export function groupDiscs (nodes: readonly TreeNode[], groups: Record<string, [number, number]>, skip?: (n: TreeNode) => boolean): Array<[number, number, number]> {
  const hit = discCache.get(nodes)
  if (hit) return hit
  const far = new Map<number, number>()
  for (const n of nodes) {
    if (n[3] === 5 || n[3] === 6 || skip?.(n)) continue // class starts have their own ring
    const g = groups[String(n[4])]
    if (!g) continue
    const d = Math.hypot(n[1] - g[0], n[2] - g[1])
    if (d > (far.get(n[4]) ?? -1)) far.set(n[4], d)
  }
  const out: Array<[number, number, number]> = []
  for (const [id, d] of far) {
    const g = groups[String(id)]
    if (g) out.push([g[0], g[1], d + 60])
  }
  discCache.set(nodes, out)
  return out
}

// screen space: call with the plain dpr transform, before the tree
export function paintBackdrop (ctx: CanvasRenderingContext2D, w: number, h: number) {
  const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2)
  grad.addColorStop(0, '#1e2839')
  grad.addColorStop(1, '#10151f')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
}

// world space: call with the tree transform, before links and nodes
export function paintGroupDiscs (ctx: CanvasRenderingContext2D, discs: Array<[number, number, number]>, scale: number) {
  ctx.beginPath()
  for (const [x, y, r] of discs) {
    ctx.moveTo(x + r, y)
    ctx.arc(x, y, r, 0, Math.PI * 2)
  }
  ctx.fillStyle = 'rgba(148, 168, 200, 0.045)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(148, 168, 200, 0.10)'
  ctx.lineWidth = 1.5 / scale
  ctx.stroke()
}
