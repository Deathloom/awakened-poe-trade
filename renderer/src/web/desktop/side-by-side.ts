// Deathloom fork (22 Dec idea 40): large-screen layout. On a wide Orbhoarder window
// (1440p and 4K screens), a tab with sub-tabs can show two of them side by side,
// each with its own picker. Settings → Appearance → Large screens. Both games
// (the same sub-tabs as the bar shows for the game). Pure parts here.

// CSS pixels: a 2560-wide 1440p window at 100 % is wide; 1920 at 100 % is not
export const SIDE_BY_SIDE_MIN_PX = 2000
export const SIDE_KEY = 'orbhoarder-local.side-by-side.v1'

export function sideBySideOn (mode: 'off' | 'wide' | undefined, width: number, subTabs: number): boolean {
  return mode === 'wide' && width >= SIDE_BY_SIDE_MIN_PX && subTabs > 1
}

// The right-hand sub-tab: the saved one when it is shown and not the left one,
// else the one after the left one (wrapping)
export function secondSub (ids: readonly string[], left: string, saved: string | undefined): string | undefined {
  if (ids.length < 2) return undefined
  if (saved && saved !== left && ids.includes(saved)) return saved
  const i = ids.indexOf(left)
  return ids[(i + 1) % ids.length] === left ? undefined : ids[(i + 1) % ids.length]
}

export type SideSaved = Record<string, string>
export function parseSideSaved (raw: string | null): SideSaved {
  try {
    const v = JSON.parse(raw ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string')) as SideSaved : {}
  } catch { return {} }
}
