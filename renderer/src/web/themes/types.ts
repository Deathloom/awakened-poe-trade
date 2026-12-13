// Deathloom fork (themes overhaul, Dec 2026): the shape of a theme. The data lives in
// appearance.ts (Classic themes), themes/game-sets.ts (PoE1 and PoE2 sets) and
// themes/leagues.ts (one theme per league, per game). Types only, no code.
import type { Game } from '@ipc/game'

export type UiFont = 'poe-sc' | 'poe' | 'system'

// standard/season/holiday/fun = the Classic themes; poe1/poe2 = each game's set; league = league themes
export type ThemeGroup = 'poe1' | 'poe2' | 'league' | 'standard' | 'season' | 'holiday' | 'fun'

// Deathloom fork (wave T1): one set of CSS variables every theme fills, so a
// theme's look (frames, rules, studs, headings) is CSS that reads tokens, not
// hard-coded colours. Unset = derived from the theme's accent / window colour.
//   --t-line    frame lines, title rules and (framed themes) headings (rgb triplet)
//   --t-alt     second accent, e.g. Hoard's verdigris (rgb triplet)
//   --t-glint   highlight on studs and price chips (rgb triplet)
//   --t-ground  window ground (colour)
//   --t-heading heading font (font-family list)
//   --t-on-accent text on an accent-filled button (rgb triplet, picked for contrast)
export interface ThemeTokens {
  line?: string
  alt?: string
  glint?: string
  heading?: UiFont
}

export interface Theme {
  name: string
  group?: ThemeGroup
  // which game the theme was made for (game sets and league themes); unset = both
  game?: Game
  // used instead of the default font (Fontin Small Caps) / Normal corners, if those weren't changed
  font?: UiFont
  rounding?: number
  // extra CSS class(es) on <html> for the theme's own style touches (theme-decor.css);
  // space-separated, each becomes lg-style-<name> (Hoard builds on Clean: 'clean hoard')
  style?: string
  // theme tokens (wave T1): extra colours as CSS variables, see themeTokens
  tokens?: ThemeTokens
  // window background decoration: CSS gradients / inline SVG drawn by us (theme-decor.ts)
  decor?: string
  // gray 100..900
  gray: string[]
  // blue 100..900 for classic (exact upstream colours), else derived from accent
  blue?: string[]
  accent: string
  // Orbhoarder window background
  windowBg: string
  // flat look: no glass panels or accent glow, whatever the glass setting says
  flat?: boolean
}
