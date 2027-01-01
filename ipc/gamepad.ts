// Deathloom fork (1 Jan 2027, ideas H9 and E8): controller keys for Xbox and PlayStation pads.
// The overlay reads the pad through the browser's Gamepad API (standard button order, so both
// kinds work) and asks main for the same action its keyboard key runs. A key is a held button
// plus a pressed one, so normal play never sets it off. Off unless turned on (Settings → Hotkeys).
// Pure; tested in tests/gamepad.test.mjs.

export type PadLayout = 'xbox' | 'playstation'
export type PadAction = 'price-check' | 'toggle-overlay' | 'scan'

export interface PadBinding { action: PadAction, hold: number, press: number }
export interface ControllerConfig {
  enabled: boolean
  layout: 'auto' | PadLayout
  bindings: PadBinding[]
}

// standard mapping: https://w3c.github.io/gamepad/#remapping
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick', 'Right stick', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Xbox']
const PLAYSTATION = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'PS']
// the small picture next to each name (text, so no icon font needed)
const XBOX_ICON = ['Ⓐ', 'Ⓑ', 'Ⓧ', 'Ⓨ', 'LB', 'RB', 'LT', 'RT', '⧉', '≡', 'L', 'R', '↑', '↓', '←', '→', 'Ⓧ']
const PS_ICON = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '⧉', '≡', 'L3', 'R3', '↑', '↓', '←', '→', 'PS']
export const PAD_BUTTONS = 17

export const PAD_ACTIONS: Array<{ action: PadAction, label: string }> = [
  { action: 'price-check', label: 'Check (price check the item under the cursor)' },
  { action: 'toggle-overlay', label: 'Open or close the overlay (like Shift+Space)' },
  { action: 'scan', label: 'Scan (map or waystone mods on screen)' }
]

export const DEFAULT_CONTROLLER: ControllerConfig = {
  enabled: false,
  layout: 'auto',
  bindings: [
    { action: 'price-check', hold: 8, press: 12 },
    { action: 'toggle-overlay', hold: 8, press: 13 },
    { action: 'scan', hold: 8, press: 14 }
  ]
}

export function buttonName (i: number, layout: PadLayout): string {
  return (layout === 'playstation' ? PLAYSTATION : XBOX)[i] ?? `Button ${i + 1}`
}
export function buttonIcon (i: number, layout: PadLayout): string {
  return (layout === 'playstation' ? PS_ICON : XBOX_ICON)[i] ?? String(i + 1)
}
export function chordName (b: { hold: number, press: number }, layout: PadLayout): string {
  return `hold ${buttonName(b.hold, layout)}, press ${buttonName(b.press, layout)}`
}

// Sony's USB vendor id, or the names Windows gives its pads
export function layoutOf (gamepadId: string, pick: 'auto' | PadLayout): PadLayout {
  if (pick !== 'auto') return pick
  return /054c|dualsense|dualshock|wireless controller|playstation/i.test(gamepadId) ? 'playstation' : 'xbox'
}

export function cleanController (raw: unknown): ControllerConfig {
  const r = (raw != null && typeof raw === 'object') ? raw as Partial<ControllerConfig> : {}
  const okBtn = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < PAD_BUTTONS
  const bindings = Array.isArray(r.bindings)
    ? r.bindings.filter((b): b is PadBinding => b != null && PAD_ACTIONS.some(a => a.action === b.action) && okBtn(b.hold) && okBtn(b.press) && b.hold !== b.press)
    : DEFAULT_CONTROLLER.bindings.map(b => ({ ...b }))
  return {
    enabled: r.enabled === true,
    layout: r.layout === 'xbox' || r.layout === 'playstation' ? r.layout : 'auto',
    bindings
  }
}

// the actions whose press button went down in this poll while their hold button is held
export function firedActions (prev: readonly boolean[], now: readonly boolean[], bindings: readonly PadBinding[]): PadAction[] {
  const out: PadAction[] = []
  for (const b of bindings) {
    if (now[b.hold] && now[b.press] && !prev[b.press]) out.push(b.action)
  }
  return out
}
