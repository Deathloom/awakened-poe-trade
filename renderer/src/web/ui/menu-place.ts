// Deathloom fork (10 Dec 2026): where a "⋯" menu opens (UiMenu.vue). Pure, so it
// is unit-tested in tests/menu-place.test.mjs. Below the button when it fits,
// above it when there is more room there, kept inside the window; a list taller
// than the room scrolls inside itself (only then).

export interface Rect { top: number, bottom: number, left: number, right: number }
export interface Size { width: number, height: number }
export interface MenuPlace { top: number, left: number, maxHeight: number, maxWidth: number }

const GAP = 4
const EDGE = 4

export function placeMenu (btn: Rect, menu: Size, view: Size, alignRight: boolean): MenuPlace {
  const below = view.height - btn.bottom - GAP - EDGE
  const above = btn.top - GAP - EDGE
  const up = menu.height > below && above > below
  const room = Math.max(0, up ? above : below)
  const h = Math.min(menu.height, room)
  const top = up ? btn.top - GAP - h : btn.bottom + GAP
  // never wider than the window (a narrow panel window)
  const maxWidth = Math.max(0, view.width - 2 * EDGE)
  const w = Math.min(menu.width, maxWidth)
  let left = alignRight ? btn.right - w : btn.left
  left = Math.min(left, view.width - EDGE - w)
  left = Math.max(EDGE, left)
  return { top: Math.round(top), left: Math.round(left), maxHeight: Math.floor(room), maxWidth: Math.floor(maxWidth) }
}
