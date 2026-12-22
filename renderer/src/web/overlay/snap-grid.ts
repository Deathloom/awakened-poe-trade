// Deathloom fork (22 Dec idea 35): card layout editor. Moving a panel or card over
// the game (Move, or the drag bar) can snap to a grid, with the grid shown while
// you drag, so cards line up anywhere on screen, not only in the corners. Grid in
// Settings → Panels and layouts → Cards over the game (this PC). Both games.
// Positions are % of the screen, as the overlay keeps them. Pure parts here.

export const SNAP_KEY = 'orbhoarder-local.snap-grid.v1'
export const SNAP_STEPS = [0, 2.5, 5] as const
export type SnapStep = typeof SNAP_STEPS[number]

export function parseSnap (raw: string | null): SnapStep {
  const v = Number(raw)
  return raw != null && (SNAP_STEPS as readonly number[]).includes(v) ? v as SnapStep : 0
}

// nearest grid line (and the screen's middle, which is always a line); 0 = no snap
export function snapPct (v: number, step: number): number {
  const c = Math.min(Math.max(v, 0), 100)
  if (!step) return c
  if (Math.abs(c - 50) <= step / 2) return 50
  return Math.min(100, Math.max(0, Math.round(c / step) * step))
}

// CSS for the grid shown while dragging: a line every `step` % across and down
export function gridBackground (step: number): string {
  if (!step) return 'none'
  const line = 'rgba(255,255,255,0.12)'
  return `linear-gradient(to right, ${line} 1px, transparent 1px) 0 0 / ${step}% ${step}%, linear-gradient(to bottom, ${line} 1px, transparent 1px) 0 0 / ${step}% ${step}%`
}

export function loadSnap (): SnapStep {
  try { return parseSnap(localStorage.getItem(SNAP_KEY)) } catch { return 0 }
}
export function saveSnap (s: SnapStep) {
  try { localStorage.setItem(SNAP_KEY, String(s)) } catch {}
}
