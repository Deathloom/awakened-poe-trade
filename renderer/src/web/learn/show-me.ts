// Deathloom fork (1 Jan 2027, "show me where"): a Help link opens its tab and points an
// arrow at it. This maps the opened place to the data-tour key of the control to point at
// (sub-tab buttons are '<view>-<sub>', top tabs are '<view>'). Tested in tests/show-me.test.mjs.
export function showMeTarget (view: string, sub?: string | null): string | null {
  if (!view || view === 'alerts') return null
  return sub ? `${view}-${sub}` : view
}

// how long the arrow looks for the control (the tab can still be loading), and how long it stays
export const SHOW_ME_FIND_MS = 3000
export const SHOW_ME_STAY_MS = 5000
