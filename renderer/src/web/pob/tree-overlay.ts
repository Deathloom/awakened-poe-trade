// Deathloom fork (Gerhard 2 Dec 2026): passive tree over the game. Draws the build's
// passives you still have to take (and the next few of your levelling step) over the
// game's own passive tree. Screen only: it never reads the game, sends no input, and
// lines up only by what you do with the mouse (drag / wheel, or two clicks).
// Pure logic (unit tested): tree units -> screen pixels, alignment, what to draw.

import type { PobTreeMapLayout, PobTreeMapNode } from '@ipc/types'

// screen = tree * s + (x, y), in overlay CSS pixels
export interface OverlayView { s: number, x: number, y: number }

export const MIN_SCALE = 0.005
export const MAX_SCALE = 2

export function clampScale (s: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s))
}

export function toScreen (v: OverlayView, tx: number, ty: number): [number, number] {
  return [tx * v.s + v.x, ty * v.s + v.y]
}

export function toTree (v: OverlayView, sx: number, sy: number): [number, number] {
  return [(sx - v.x) / v.s, (sy - v.y) / v.s]
}

// wheel / + - keys: zoom around a screen point (it stays where it is)
export function zoomAt (v: OverlayView, px: number, py: number, factor: number): OverlayView {
  const s = clampScale(v.s * factor)
  const k = s / v.s
  return { s, x: px - (px - v.x) * k, y: py - (py - v.y) * k }
}

export function pan (v: OverlayView, dx: number, dy: number): OverlayView {
  return { s: v.s, x: v.x + dx, y: v.y + dy }
}

// Two passives, each clicked on the overlay and then where the game shows it:
// scale from the distance between them, offset so both land (the game's tree
// is never rotated, so no rotation). null when the two points are too close.
export function solveTwoPoint (
  a: [number, number], screenA: [number, number],
  b: [number, number], screenB: [number, number]
): OverlayView | null {
  const dt = Math.hypot(b[0] - a[0], b[1] - a[1])
  const ds = Math.hypot(screenB[0] - screenA[0], screenB[1] - screenA[1])
  if (dt < 1 || ds < 4) return null
  const s = clampScale(ds / dt)
  // average of both so a small miss-click splits the error
  const x = ((screenA[0] - a[0] * s) + (screenB[0] - b[0] * s)) / 2
  const y = ((screenA[1] - a[1] * s) + (screenB[1] - b[1] * s)) / 2
  return { s, x, y }
}

// first time (nothing saved): the passives to draw fill most of the screen height
export function fitView (points: Array<[number, number]>, w: number, h: number): OverlayView {
  if (!points.length || w <= 0 || h <= 0) return { s: 0.1, x: w / 2, y: h / 2 }
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity
  for (const [x, y] of points) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  const s = clampScale(Math.min(w * 0.8 / Math.max(1, x1 - x0), h * 0.8 / Math.max(1, y1 - y0)))
  return { s, x: w / 2 - (x0 + x1) / 2 * s, y: h / 2 - (y0 + y1) / 2 * s }
}

// saved alignment: per game and per overlay size (another resolution = another view)
export function viewKey (game: string, w: number, h: number): string {
  return `${game === 'poe2' ? 'poe2' : 'poe1'}:${Math.round(w)}x${Math.round(h)}`
}

export function validView (v: unknown): v is OverlayView {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  return typeof o.s === 'number' && typeof o.x === 'number' && typeof o.y === 'number' &&
    Number.isFinite(o.s) && Number.isFinite(o.x) && Number.isFinite(o.y) && o.s > 0
}

export type MarkState = 'todo' | 'next' | 'have'
export interface OverlayMark {
  id: number
  x: number
  y: number
  kind: number
  name: string
  state: MarkState
  // 1-based, the next passives of the levelling step
  no?: number
}
export interface OverlayMarks {
  marks: OverlayMark[]
  // path lines between two passives of the build (one of them still to take)
  links: Array<[number, number, number, number, boolean]>
  todo: number
}

// Ascendancy passives sit in their own panel in game (not where PoB puts them),
// and the class start is drawn by the game: neither is marked.
export function drawable (n: PobTreeMapNode): boolean {
  return !n[7] && n[3] !== 5 && n[3] !== 6
}

// target: the build's passives (or the levelling tree's); have: taken already
// (levelling step, or empty when unknown); next: the next passives in order
export function overlayMarks (
  layout: PobTreeMapLayout, target: Set<number>, have: Set<number>, next: number[], showHave: boolean
): OverlayMarks {
  const byId = new Map<number, PobTreeMapNode>()
  for (const n of layout.nodes) byId.set(n[0], n)
  const nextNo = new Map(next.map((id, i) => [id, i + 1]))
  const marks: OverlayMark[] = []
  let todo = 0
  for (const id of target) {
    const n = byId.get(id)
    if (!n || !drawable(n)) continue
    const no = nextNo.get(id)
    const state: MarkState = no != null ? 'next' : have.has(id) ? 'have' : 'todo'
    if (state !== 'have') todo++
    if (state === 'have' && !showHave) continue
    marks.push({ id, x: n[1], y: n[2], kind: n[3], name: n[6], state, no })
  }
  const links: OverlayMarks['links'] = []
  for (const [a, b] of layout.links) {
    if (!target.has(a) || !target.has(b)) continue
    const na = byId.get(a); const nb = byId.get(b)
    if (!na || !nb || !drawable(na) || !drawable(nb)) continue
    const done = have.has(a) && have.has(b)
    if (done && !showHave) continue
    links.push([na[1], na[2], nb[1], nb[2], done])
  }
  return { marks, links, todo }
}

// the mark under a screen point (two-point alignment picks a passive)
export function markAt (v: OverlayView, marks: OverlayMark[], sx: number, sy: number, minPx = 10): OverlayMark | null {
  let best: OverlayMark | null = null
  let bestD = Infinity
  for (const m of marks) {
    const [x, y] = toScreen(v, m.x, m.y)
    const d = Math.hypot(x - sx, y - sy)
    const r = Math.max(minPx, radiusOf(m.kind) * v.s)
    if (d <= r && d < bestD) { best = m; bestD = d }
  }
  return best
}

// node size in tree units, as PoB draws them (normal, notable, keystone, mastery, socket)
const KIND_RADIUS = [10, 16, 22, 14, 14, 30, 16]
export function radiusOf (kind: number): number {
  return KIND_RADIUS[kind] ?? 10
}
