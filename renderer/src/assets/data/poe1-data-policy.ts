// Deathloom fork (review item 8, memory per window): which windows load the PoE1
// item and stat data (~4.4 MB in English, more in other languages) when they
// start. Every window loads the whole app; before, each one also loaded this
// data, whatever the game. Pure (no imports); tested in tests/poe1-data-policy.test.mjs.
//
// A window that doesn't load it at start still gets it on first use (the data
// module loads it the first time something looks an item or stat up, and the
// item handlers wait for it), so this only decides what is loaded up front.

// Pinned panels (their own window, ?hud=<panel>) that never read the PoE1 item
// or stat data: nothing their panel shows looks an item or a stat up (checked
// against every import path from the panel's body, 12 Dec 2026). They only use
// the client strings, which every window loads.
export const PANELS_WITHOUT_ITEM_DATA: ReadonlySet<string> = new Set(['guide', 'tree', 'atlas', 'session', 'cheats'])

export interface DataWindow {
  // the pinned panel this window shows (?hud=<panel>; 'all' for the shared
  // window), null for the overlay, the Orbhoarder windows and the phone page
  hudPanel: string | null
}

// Load the PoE1 item/stat data now? PoE2 has its own data (loaded when used),
// so a window starting in PoE2 mode doesn't load PoE1's; it's loaded when the
// game switches to PoE1 (wantsPoe1Data again on each switch), or on first use.
export function wantsPoe1Data (win: DataWindow, game: string): boolean {
  if (win.hudPanel != null && PANELS_WITHOUT_ITEM_DATA.has(win.hudPanel)) return false
  return game !== 'poe2'
}
