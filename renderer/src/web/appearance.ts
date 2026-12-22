// Deathloom fork: themes and look settings (Settings → Appearance).
// Tailwind's gray and blue colours, corner rounding and panel opacity are CSS
// variables (tailwind.config.js); this file sets them for the chosen theme.
// Gray = surfaces and text, blue = the accent colour.
// Themes overhaul (Dec 2026): a theme set per game (themes/game-sets.ts), one theme
// per league per game (themes/leagues.ts), and the older themes kept as "Classic".
import type { Game } from '@ipc/game'
import { decorAt, splitLayers } from './theme-decor'
import { storageGame } from './game-storage'
import type { Theme, ThemeGroup, ThemeTokens, UiFont } from './themes/types'
import { GAME_SET_THEMES, type GameSetThemeId } from './themes/game-sets'
import { LEAGUE_THEMES, LEAGUE_THEME_RECORDS, type LeagueTheme, type LeagueThemeId } from './themes/leagues'
import './ui-shared.css'
import './theme-decor.css'
import './motion.css'

export type { Theme, ThemeGroup, ThemeTokens, UiFont, LeagueTheme }
export { LEAGUE_THEMES }

// the older themes, kept unchanged under "Classic" in Settings → Appearance
export type ClassicThemeId = 'hoard' | 'clean' | 'classic' | 'midnight' | 'ember' | 'abyss' | 'contrast' |
  // seasons and holidays (also picked by date in Seasonal mode)
  'summer' | 'autumn' | 'winter' | 'spring' |
  'halloween' | 'festive' | 'newyear' | 'easter' | 'valentine' |
  // fun
  'goblin' | 'potato' | 'comic' | 'vendor' | 'mirror'
export type ThemeId = ClassicThemeId | GameSetThemeId | LeagueThemeId
// fixed = the picked theme; seasonal = by today's date; league = by the league in Settings → General
export type ThemeMode = 'fixed' | 'seasonal' | 'league'

export interface AppearanceConfig {
  theme: ThemeId
  themeMode: ThemeMode
  // seasons follow this half of the world (Gerhard is in South Africa)
  hemisphere: 'south' | 'north'
  // Seasonal mode: Halloween, festive, New Year, Easter, Valentine's override the season for a few days
  holidays: boolean
  // our own CSS/SVG background decoration of the theme (Orbhoarder window, theme background only)
  decorations: boolean
  // Deathloom fork (16 Nov 2026): small print a bit bigger, brighter and in a plain font
  readableText: boolean
  // Deathloom fork (17 Dec 2026, idea 23): compact = tighter spacing (1080p screens)
  density?: 'normal' | 'compact'
  // Deathloom fork (22 Dec ideas, #39): a thin strip along the top of the Orbhoarder window
  // in the game's colour (orange PoE1, teal PoE2, as on the game tags)
  gameStrip: boolean
  // Deathloom fork (22 Dec ideas, #40): wide = on a wide window (1440p, 4K), tabs with
  // sub-tabs show two of them side by side
  sideBySide?: 'off' | 'wide'
  // Deathloom fork (27 Nov 2026, Q25): red/green (bad/good, down/up) become
  // orange/blue everywhere, so red-green colour blindness can tell them apart
  colorBlind: boolean
  // full: transitions, panels easing in, theme backgrounds that move; subtle: transitions only; off
  motion: 'full' | 'subtle' | 'off'
  // Orbhoarder window: panels are frosted glass over the background (blurred, see-through)
  glass: boolean
  // how visible the theme's decorations are, % (100 = as drawn)
  decorStrength: number
  // '' = the theme's own accent
  accent: string
  font: UiFont
  // 0 = square, 1 = normal, 2 = round
  rounding: number
  // 40–100 (%), panels in the overlay over the game
  overlayOpacity: number
  // Orbhoarder window
  windowBg: 'theme' | 'color' | 'image'
  windowBgColor: string
  // file name in the uploads folder
  windowBgImage: string
  // 0–90 (%), darkens the background image so text stays readable
  windowBgDim: number
  // 40–100 (%), panels in the window over the background
  windowOpacity: number
  // Deathloom fork (16 Nov 2026): set once the Clean look became the default
  cleanV1?: boolean
  // Deathloom fork (wave T, 1 Dec 2026): set once Hoard became the default
  hoardV1?: boolean
  // Deathloom fork (themes overhaul, Dec 2026): set once "Match the current league" became the default
  leagueV1?: boolean
}

// theme = the picked theme, also used in league mode when the league has no theme yet
export const defaultAppearance = (): AppearanceConfig => ({
  theme: 'hoard',
  themeMode: 'league',
  hemisphere: 'south',
  holidays: true,
  decorations: true,
  readableText: true,
  density: 'normal',
  gameStrip: true,
  sideBySide: 'off',
  colorBlind: false,
  motion: 'full',
  glass: true,
  decorStrength: 180,
  accent: '',
  font: 'poe-sc',
  rounding: 1,
  overlayOpacity: 100,
  windowBg: 'theme',
  windowBgColor: '#1a202c',
  windowBgImage: '',
  windowBgDim: 50,
  windowOpacity: 100
})

// One-time moves of saved looks to a newer default. Each only touches a look that is
// still on the old default (that theme, picked, the theme's own accent); anyone who
// picked something keeps it. Config.ts runs this for the look of each window.
export function upgradeAppearance (saved: Partial<AppearanceConfig> | undefined): AppearanceConfig {
  // a look saved before theme modes existed was a picked theme
  const look: AppearanceConfig = { ...defaultAppearance(), ...(saved && saved.themeMode == null ? { themeMode: 'fixed' as const } : {}), ...saved }
  // 16 Nov 2026: Classic → Clean
  if (!look.cleanV1) {
    if (look.theme === 'classic' && look.themeMode === 'fixed' && !look.accent) look.theme = 'clean'
    look.cleanV1 = true
  }
  // 1 Dec 2026: Clean → Hoard
  if (!look.hoardV1) {
    if (look.theme === 'clean' && look.themeMode === 'fixed' && !look.accent) look.theme = 'hoard'
    look.hoardV1 = true
  }
  // Dec 2026 themes overhaul: Hoard (picked) → Match the current league, with Hoard
  // kept as the theme for leagues without one
  if (!look.leagueV1) {
    if (look.theme === 'hoard' && look.themeMode === 'fixed' && !look.accent) look.themeMode = 'league'
    look.leagueV1 = true
  }
  return look
}

const CLASSIC_BLUE = ['#ebf8ff', '#bee3f8', '#90cdf4', '#63b3ed', '#4299e1', '#3182ce', '#2b6cb0', '#2c5282', '#2a4365']

const CLASSIC_THEMES: Record<ClassicThemeId, Theme> = {
  // Deathloom fork (wave T2, 1 Dec 2026): Orbhoarder's own look (the picked theme by
  // default, used in league mode when the league has no theme).
  // Dark ground with an olive undertone, antique gold for money, verdigris for
  // the goblin; thin gold frames with small coin studs in the corners and a gold
  // hairline under titles (theme-decor.css, lg-style-hoard). Own CSS/SVG only.
  hoard: {
    name: 'Hoard (goblin green and antique gold)',
    gray: ['#f4efdd', '#e2dbc0', '#c8c2a4', '#a19f84', '#7d7c66', '#565845', '#30342a', '#1b1f1a', '#111411'],
    accent: '#c9a24c',
    windowBg: '#0c0d0a',
    font: 'system',
    style: 'clean hoard',
    decor: 'hoard',
    flat: true,
    tokens: { line: '#b8923f', alt: '#4fa08a', glint: '#f3d98a', heading: 'poe-sc' }
  },
  // Deathloom fork (16 Nov 2026): the default look. Flat surfaces, neutral greys
  // with more contrast between text and background, system font, one accent.
  clean: {
    name: 'Clean (flat, easy to read)',
    gray: ['#f8f9fb', '#eceff3', '#dde1e7', '#c4cad3', '#a3abb8', '#7d8696', '#3d434f', '#22262e', '#14161b'],
    accent: '#4f8cff',
    windowBg: '#0e1014',
    font: 'system',
    style: 'clean',
    flat: true
  },
  classic: {
    name: 'Classic',
    gray: ['#f7fafc', '#edf2f7', '#e2e8f0', '#cbd5e0', '#a0aec0', '#718096', '#4a5568', '#2d3748', '#1a202c'],
    blue: CLASSIC_BLUE,
    accent: '#4299e1',
    windowBg: '#1a202c'
  },
  midnight: {
    name: 'Midnight (modern dark)',
    gray: ['#f5f7fa', '#e8ecf2', '#d5dbe5', '#b9c2d0', '#9aa4b5', '#6b7588', '#3f4757', '#232833', '#14171e'],
    accent: '#5b8def',
    windowBg: '#0d0f14'
  },
  ember: {
    name: 'Wraeclast (warm, PoE style)',
    gray: ['#faf6ee', '#f1e8d6', '#e4d5b7', '#cdb995', '#b09c7a', '#7f6f55', '#524735', '#2e2820', '#1a1611'],
    accent: '#c8a24a',
    windowBg: '#110e0a'
  },
  abyss: {
    name: 'Abyss (deep purple)',
    gray: ['#f7f5fb', '#ebe7f3', '#d9d2e8', '#bdb2d3', '#9f93b8', '#6f6488', '#463d5a', '#28223a', '#171323'],
    accent: '#a57bf0',
    windowBg: '#0e0b16'
  },
  contrast: {
    name: 'High contrast',
    gray: ['#ffffff', '#ffffff', '#f5f5f5', '#e5e5e5', '#d4d4d4', '#a3a3a3', '#525252', '#1f1f1f', '#000000'],
    accent: '#ffd400',
    windowBg: '#000000'
  },
  // seasons
  summer: {
    name: 'Summer (sunny gold)',
    group: 'season',
    gray: ['#fffaf0', '#fdf0d8', '#f3dfba', '#dcc49a', '#bba57c', '#86745a', '#55493a', '#302922', '#1b1712'],
    accent: '#f59e0b',
    windowBg: '#16120d',
    decor: 'summer'
  },
  autumn: {
    name: 'Autumn (rust and falling leaves)',
    group: 'season',
    gray: ['#fbf6f2', '#f2e6dc', '#e3cfbf', '#c9ae98', '#a88b75', '#7a6252', '#4e3f35', '#2d241f', '#1a1411'],
    accent: '#d9662b',
    windowBg: '#120d0a',
    decor: 'autumn'
  },
  winter: {
    name: 'Winter (ice blue, snow)',
    group: 'season',
    gray: ['#f5fafd', '#e6f1f8', '#d0e2ee', '#afc6d8', '#8ea7bb', '#62788b', '#3d4c5a', '#232c36', '#131a21'],
    accent: '#7cc6f0',
    windowBg: '#0b1117',
    decor: 'winter'
  },
  spring: {
    name: 'Spring (fresh green, blossoms)',
    group: 'season',
    gray: ['#f6fbf5', '#e8f3e5', '#d2e6cd', '#b0cca9', '#8fae88', '#62805d', '#3f533c', '#243023', '#141c14'],
    accent: '#e48bbf',
    windowBg: '#0d130d',
    decor: 'spring'
  },
  // holidays
  halloween: {
    name: 'Halloween (pumpkin orange)',
    group: 'holiday',
    gray: ['#faf6fb', '#efe6f2', '#dccde3', '#c0abc9', '#a28bad', '#73607d', '#4a3c52', '#2a2130', '#18121c'],
    accent: '#ff7a1a',
    windowBg: '#0f0a12',
    decor: 'halloween'
  },
  festive: {
    name: 'Festive (pine, red and fairy lights)',
    group: 'holiday',
    gray: ['#f6faf6', '#e6f0e7', '#cfe0d1', '#adc6b0', '#8ba88f', '#5f7a63', '#3c4f3f', '#223024', '#131c15'],
    accent: '#e0393e',
    windowBg: '#0c130d',
    decor: 'festive'
  },
  newyear: {
    name: 'New Year (midnight and confetti)',
    group: 'holiday',
    gray: ['#f7f8fb', '#e9ecf4', '#d4d9e8', '#b4bcd3', '#949db8', '#666f8a', '#41485d', '#252a37', '#14171f'],
    accent: '#f2c94c',
    windowBg: '#0b0d14',
    decor: 'newyear'
  },
  easter: {
    name: 'Easter (pastel eggs)',
    group: 'holiday',
    gray: ['#fbf8fd', '#f1ebf6', '#e2d7ec', '#c8b8d7', '#aa98bc', '#7a6a8c', '#4e445b', '#2c2735', '#1a1720'],
    accent: '#8fd3a8',
    windowBg: '#121017',
    decor: 'easter'
  },
  valentine: {
    name: "Valentine's (rose and hearts)",
    group: 'holiday',
    gray: ['#fdf6f8', '#f6e6eb', '#ebcdd7', '#d5a9b8', '#b98799', '#875f6d', '#573e48', '#321f27', '#1e1217'],
    accent: '#ff4d79',
    windowBg: '#140b0f',
    decor: 'valentine'
  },
  // fun
  goblin: {
    name: 'Orbhoarder (goblin green and gold coins)',
    group: 'fun',
    gray: ['#f6fbf2', '#e8f3dc', '#d1e6b9', '#b0cc8f', '#8fae6c', '#62804a', '#3f5530', '#24321b', '#141d0f'],
    accent: '#e8b923',
    windowBg: '#0c1208',
    decor: 'goblin'
  },
  potato: {
    name: 'Potato PC (chunky, square, low-res)',
    group: 'fun',
    gray: ['#f4f1ea', '#e6e0d2', '#d1c8b2', '#b3a888', '#958a6a', '#6b6249', '#47412f', '#2b271c', '#1a1710'],
    accent: '#d4a64a',
    windowBg: '#15120c',
    font: 'system',
    rounding: 0,
    style: 'potato',
    decor: 'potato'
  },
  comic: {
    name: 'Comic Exile (wobbly corners, halftone)',
    group: 'fun',
    gray: ['#fbfbff', '#eef0fb', '#dadff4', '#bac2e6', '#9aa3d0', '#6c74a2', '#454b6e', '#272b43', '#161828'],
    accent: '#ffd23f',
    windowBg: '#12142a',
    font: 'poe',
    rounding: 2,
    style: 'comic',
    decor: 'comic'
  },
  vendor: {
    name: 'Vendor Trash (brown, grey, scraps)',
    group: 'fun',
    gray: ['#f5f3f0', '#e8e4de', '#d3ccc2', '#b5ab9e', '#968b7d', '#6b6257', '#463f38', '#2a2622', '#191714'],
    accent: '#a68a5b',
    windowBg: '#14120f',
    style: 'vendor',
    decor: 'vendor'
  },
  mirror: {
    name: 'Mirror Tier (absurdly shiny)',
    group: 'fun',
    gray: ['#fffcf0', '#fdf3cf', '#f7e39e', '#e9c96a', '#c9a646', '#8f7530', '#5c4b20', '#352b13', '#1e180a'],
    accent: '#ffd700',
    windowBg: '#120e05',
    style: 'mirror',
    decor: 'mirror'
  }
}

export const THEMES: Record<ThemeId, Theme> = { ...CLASSIC_THEMES, ...GAME_SET_THEMES, ...LEAGUE_THEME_RECORDS }

export const themeGroup = (id: ThemeId): ThemeGroup => THEMES[id]?.group ?? 'standard'
// which game a theme was made for; Classic themes are for both
export const themeGame = (id: ThemeId): Game | 'both' => THEMES[id]?.game ?? 'both'

export interface ThemeSection {
  id: ThemeGroup
  name: string
  // GameTag shown on the section heading
  game: Game | 'both'
  // one of the older themes' groups, shown under "Classic themes"
  classic: boolean
  themes: ThemeId[]
}

const GAME_NAME: Record<Game, string> = { poe1: 'PoE1', poe2: 'PoE2' }

// The picker's sections: the game being played first, then the other game's set,
// league themes (this game's first, newest first), then the Classic groups.
export function themeSections (game: Game): ThemeSection[] {
  const ids = Object.keys(THEMES) as ThemeId[]
  const inGroup = (g: ThemeGroup) => ids.filter(id => themeGroup(id) === g)
  const other: Game = game === 'poe2' ? 'poe1' : 'poe2'
  const leagues = [...LEAGUE_THEMES].reverse()
  // each theme once (two league lines may share a theme); one not in LEAGUE_THEMES still shows, at the end
  const leagueIds: ThemeId[] = [...new Set<ThemeId>([
    ...leagues.filter(l => l.game === game).map(l => l.theme),
    ...leagues.filter(l => l.game !== game).map(l => l.theme),
    ...inGroup('league')
  ])]
  return [
    { id: game, name: `${GAME_NAME[game]} themes`, game, classic: false, themes: inGroup(game) },
    { id: other, name: `${GAME_NAME[other]} themes`, game: other, classic: false, themes: inGroup(other) },
    { id: 'league', name: 'League themes', game: 'both', classic: false, themes: leagueIds },
    { id: 'standard', name: 'Everyday', game: 'both', classic: true, themes: inGroup('standard') },
    { id: 'season', name: 'Seasons', game: 'both', classic: true, themes: inGroup('season') },
    { id: 'holiday', name: 'Holidays', game: 'both', classic: true, themes: inGroup('holiday') },
    { id: 'fun', name: 'Just for fun', game: 'both', classic: true, themes: inGroup('fun') }
  ]
}

// The theme for a league id (Settings → General → League, e.g. "Covens",
// "Hardcore Covens", "SSF Covens") in the given game. Only that game's league
// themes are looked at. To add a league: themes/leagues.ts. No match → null.
export function leagueThemeEntry (leagueId: string | undefined, game: Game): LeagueTheme | null {
  if (!leagueId) return null
  return LEAGUE_THEMES.find(l => l.game === game && l.match.test(leagueId)) ?? null
}
export function leagueTheme (leagueId: string | undefined, game: Game): ThemeId | null {
  return leagueThemeEntry(leagueId, game)?.theme ?? null
}
// the newest league theme of a game (its current league)
export function currentLeagueTheme (game: Game): LeagueTheme | null {
  return [...LEAGUE_THEMES].reverse().find(l => l.game === game) ?? null
}

// Easter Sunday (Gregorian calendar, anonymous algorithm)
export function easterSunday (year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const dayNo = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000)

export function holidayFor (date: Date): ThemeId | null {
  const m = date.getMonth() + 1
  const d = date.getDate()
  if ((m === 12 && d === 31) || (m === 1 && d <= 2)) return 'newyear'
  if (m === 12 && d >= 15) return 'festive'
  if ((m === 10 && d >= 24) || (m === 11 && d === 1)) return 'halloween'
  if (m === 2 && d >= 12 && d <= 15) return 'valentine'
  // Good Friday to Easter Monday
  const diff = dayNo(date) - dayNo(easterSunday(date.getFullYear()))
  if (diff >= -2 && diff <= 1) return 'easter'
  return null
}

export function seasonFor (date: Date, hemisphere: 'south' | 'north'): ThemeId {
  const m = date.getMonth() + 1
  const south: ThemeId = (m === 12 || m <= 2) ? 'summer' : m <= 5 ? 'autumn' : m <= 8 ? 'winter' : 'spring'
  if (hemisphere === 'south') return south
  return ({ summer: 'winter', autumn: 'spring', winter: 'summer', spring: 'autumn' } as Record<string, ThemeId>)[south]
}

export function seasonalTheme (date: Date, hemisphere: 'south' | 'north', holidays: boolean): ThemeId {
  return (holidays ? holidayFor(date) : null) ?? seasonFor(date, hemisphere)
}

export interface ActiveTheme {
  id: ThemeId
  // e.g. "Seasonal: Spring (southern hemisphere)"
  why: string
  // Seasonal mode: the next theme and the day it starts
  next?: { id: ThemeId, date: Date }
}

export function resolveTheme (cfg: Partial<AppearanceConfig> | undefined, leagueId?: string, game: Game = storageGame(), now = new Date()): ActiveTheme {
  const a = { ...defaultAppearance(), ...cfg }
  const picked: ThemeId = THEMES[a.theme] ? a.theme : defaultAppearance().theme
  if (a.themeMode === 'seasonal') {
    const id = seasonalTheme(now, a.hemisphere, a.holidays)
    let next: ActiveTheme['next']
    for (let i = 1; i <= 370; i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
      const nid = seasonalTheme(day, a.hemisphere, a.holidays)
      if (nid !== id) { next = { id: nid, date: day }; break }
    }
    const kind = themeGroup(id) === 'holiday' ? 'holiday' : `${a.hemisphere}ern hemisphere`
    return { id, why: `Seasonal: ${THEMES[id].name} (${kind})`, next }
  }
  if (a.themeMode === 'league') {
    const entry = leagueThemeEntry(leagueId, game)
    if (entry) return { id: entry.theme, why: `${GAME_NAME[game]} league ${leagueId}: ${THEMES[entry.theme].name}` }
    return { id: picked, why: `No ${GAME_NAME[game]} theme for ${leagueId ? `league ${leagueId}` : 'the league'} yet, so your picked theme: ${THEMES[picked].name}` }
  }
  return { id: picked, why: THEMES[picked].name }
}

export const FONTS: Record<UiFont, { name: string, css: string }> = {
  'poe-sc': { name: 'Fontin Small Caps (PoE style; a theme with its own font uses that instead)', css: 'FontinSmallCaps, FrizQuadrataC' },
  'poe': { name: 'Fontin', css: 'Fontin, FrizQuadrataC' },
  'system': { name: 'System (Segoe UI)', css: '"Segoe UI", system-ui, sans-serif' }
}

function hexToRgb (hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim())
  if (!m) return null
  let h = m[1]
  if (h.length === 3) h = h.split('').map(c => c + c).join('')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)) as [number, number, number]
}

// 100..900 shades around the accent (500): lighter toward white, darker toward black
export function accentShades (accent: string): string[] | null {
  const c = hexToRgb(accent)
  if (!c) return null
  const W: [number, number, number] = [255, 255, 255]
  const K: [number, number, number] = [0, 0, 0]
  const steps: Array<[typeof W, number]> = [[W, 0.88], [W, 0.7], [W, 0.48], [W, 0.24], [W, 0], [K, 0.14], [K, 0.3], [K, 0.45], [K, 0.6]]
  return steps.map(([to, t]) => mix(c, to, t).join(' '))
}

// Tailwind's red and green (100..900). Colour-blind: Okabe–Ito vermilion and blue
// ramps, the pair red-green colour blind people tell apart best.
const RED = ['#fff5f5', '#fed7d7', '#feb2b2', '#fc8181', '#f56565', '#e53e3e', '#c53030', '#9b2c2c', '#742a2a']
const GREEN = ['#f0fff4', '#c6f6d5', '#9ae6b4', '#68d391', '#48bb78', '#38a169', '#2f855a', '#276749', '#22543d']
export const CB_BAD = '#e66a1f'
export const CB_GOOD = '#3d9be0'

export function statusShades (colorBlind: boolean): { red: string[], green: string[] } {
  if (!colorBlind) return { red: RED.map(triplet), green: GREEN.map(triplet) }
  return { red: accentShades(CB_BAD)!, green: accentShades(CB_GOOD)! }
}

const triplet = (hex: string) => (hexToRgb(hex) ?? [0, 0, 0]).join(' ')

export function isValidColor (hex: string): boolean {
  return hexToRgb(hex) != null
}

// ── Reading clarity (themes overhaul, Dec 2026) ─────────────────────────────
// WCAG 2 relative luminance and contrast ratio, so every theme can be checked:
// body text 4.5:1, muted text and button edges 3:1 (tests/appearance-themes.test.mjs).
export function relativeLuminance (hex: string): number {
  const c = hexToRgb(hex) ?? [0, 0, 0]
  const lin = c.map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}
export function contrastRatio (a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
// colour fg at alpha over bg, as #rrggbb
export function blend (fg: string, alpha: number, bg: string): string {
  const f = hexToRgb(fg) ?? [0, 0, 0]
  const b = hexToRgb(bg) ?? [0, 0, 0]
  return '#' + mix(b, f, alpha).map(v => v.toString(16).padStart(2, '0')).join('')
}
// text on an accent-filled button: the theme's dark ground if it reads well (4.5:1),
// else white or black, whichever reads better (one of them always reaches 4.5:1)
export function onAccent (accent: string, ground: string): string {
  if (contrastRatio(ground, accent) >= 4.5) return ground
  return contrastRatio('#ffffff', accent) >= contrastRatio('#000000', accent) ? '#ffffff' : '#000000'
}

// The edges the shared button styles draw (ui-shared.css, theme-decor.css):
// a g-500 line at 80% over a g-700 button; framed themes a line-token edge at 90%
// over a g-800 button. Keep these in step with the CSS.
export const BUTTON_EDGE_ALPHA = 0.8
export const FRAMED_EDGE_ALPHA = 0.9

export interface ContrastCheck { what: string, ratio: number, min: number }

// every text and button colour pair a theme draws, with the ratio it needs
export function themeContrast (theme: Theme): ContrastCheck[] {
  const g = theme.gray
  const [g100, g200, g300, g400, g500, , g700, g800, g900] = g
  const accent = theme.accent
  const c = (what: string, a: string, b: string, min: number): ContrastCheck => ({ what, ratio: contrastRatio(a, b), min })
  const edge = blend(g500, BUTTON_EDGE_ALPHA, g700)
  const out = [
    c('Body text on panels', g200, g900, 4.5),
    c('Body text on raised panels', g200, g800, 4.5),
    c('Body text on the window', g200, theme.windowBg, 4.5),
    c('Text in fields', g100, theme.windowBg, 4.5),
    c('Muted text on panels', g400, g900, 3),
    c('Muted text on raised panels', g400, g800, 3),
    c('Button text', g300, g700, 4.5),
    c('Menu button text', g200, g700, 4.5),
    c('Button edge on panels', edge, g900, 3),
    c('Button edge on raised panels', edge, g800, 3),
    c('Focus ring', accent, g900, 3),
    c('Main button text', onAccent(accent, theme.windowBg), accent, 4.5),
    c('Highlighted button text', g100, blend(accent, 0.25, g900), 4.5)
  ]
  const line = theme.tokens?.line
  if (line && (theme.style ?? '').split(/\s+/).includes('relic')) {
    const framed = blend(line, FRAMED_EDGE_ALPHA, g800)
    out.push(
      c('Headings', line, g900, 4.5),
      c('Framed button edge on panels', framed, g900, 3),
      c('Framed button edge on raised panels', framed, g800, 3),
      c('Framed button text', g200, g800, 4.5)
    )
  }
  return out
}

// wave T1: fill the theme tokens (see ThemeTokens). Same for PoE1 and PoE2.
export function themeTokens (theme: Pick<Theme, 'tokens' | 'windowBg'>, accent: string, font: UiFont): Record<string, string> {
  const t = theme.tokens ?? {}
  const tri = (hex: string | undefined, fallback: string) => triplet(hex && isValidColor(hex) ? hex : fallback)
  const ground = isValidColor(theme.windowBg) ? theme.windowBg : '#000000'
  return {
    '--t-line': tri(t.line, accent),
    '--t-alt': tri(t.alt, accent),
    '--t-glint': tri(t.glint, '#ffffff'),
    '--t-ground': theme.windowBg,
    '--t-heading': (FONTS[t.heading ?? font] ?? FONTS['poe-sc']).css,
    '--t-on-accent': triplet(isValidColor(accent) ? onAccent(accent, ground) : '#ffffff')
  }
}

function applyTokens (theme: Theme, accent: string, font: UiFont): void {
  const root = document.documentElement.style
  for (const [k, v] of Object.entries(themeTokens(theme, accent, font))) root.setProperty(k, v)
}

export type Surface = 'overlay' | 'hud' | 'desktop'

// 22 Dec ideas #39: the game colour strip shows in the Orbhoarder window only (never over the game)
export function gameStripOn (a: Partial<AppearanceConfig> | undefined, surface: Surface): boolean {
  return surface === 'desktop' && a?.gameStrip !== false
}

let lastApplied: { cfg: Partial<AppearanceConfig> | undefined, surface: Surface, leagueId?: string, game: Game, id: ThemeId } | null = null
let timer: ReturnType<typeof setInterval> | null = null

// game: the game being played (league themes are per game); unset = the one Config.ts set last
export function applyAppearance (cfg: Partial<AppearanceConfig> | undefined, surface: Surface, leagueId?: string, game: Game = storageGame()): void {
  const a = { ...defaultAppearance(), ...cfg }
  const active = resolveTheme(a, leagueId, game)
  const theme = THEMES[active.id] ?? THEMES.hoard
  const root = document.documentElement.style
  lastApplied = { cfg, surface, leagueId, game, id: active.id }
  // Seasonal: switch at midnight while the app keeps running
  if (!timer) {
    timer = setInterval(() => {
      if (!lastApplied) return
      const now = resolveTheme(lastApplied.cfg, lastApplied.leagueId, lastApplied.game).id
      if (now !== lastApplied.id) applyAppearance(lastApplied.cfg, lastApplied.surface, lastApplied.leagueId, lastApplied.game)
    }, 10 * 60 * 1000)
  }

  theme.gray.forEach((hex, i) => { root.setProperty(`--g-${(i + 1) * 100}`, triplet(hex)) })

  const accent = a.accent && isValidColor(a.accent) ? a.accent : theme.accent
  const blue = (!a.accent && theme.blue)
    ? theme.blue.map(triplet)
    : (accentShades(accent) ?? CLASSIC_BLUE.map(triplet))
  blue.forEach((rgb, i) => { root.setProperty(`--b-${(i + 1) * 100}`, rgb) })
  root.setProperty('--accent', triplet(accent))
  const status = statusShades(a.colorBlind === true)
  status.red.forEach((rgb, i) => { root.setProperty(`--r-${(i + 1) * 100}`, rgb) })
  status.green.forEach((rgb, i) => { root.setProperty(`--gn-${(i + 1) * 100}`, rgb) })

  // a theme's own corners / font only replace the defaults (Normal, Fontin Small Caps)
  const rounding = (a.rounding === 1 && theme.rounding != null) ? theme.rounding : a.rounding
  const font = (a.font === 'poe-sc' && theme.font) ? theme.font : a.font
  root.setProperty('--round', String(Math.max(0, Math.min(2, rounding))))
  root.setProperty('--ui-font', (FONTS[font] ?? FONTS['poe-sc']).css)
  applyTokens(theme, accent, font)

  const cls = document.documentElement.classList
  Array.from(cls).filter(c => c.startsWith('lg-style-') || c.startsWith('lg-motion-') || c.startsWith('lg-ambient') || c.startsWith('lg-game-poe')).forEach(c => { cls.remove(c) })
  // which game's look is on (CSS can tell PoE1 and PoE2 framed themes apart)
  cls.add(`lg-game-${game}`)
  for (const s of (theme.style ?? '').split(/\s+/).filter(Boolean)) cls.add(`lg-style-${s}`)
  const motion = a.motion === 'off' || a.motion === 'subtle' ? a.motion : 'full'
  cls.add(`lg-motion-${motion}`)
  cls.toggle('lg-readable', a.readableText !== false)
  cls.toggle('lg-compact', a.density === 'compact')
  cls.toggle('lg-game-strip', gameStripOn(a, surface))

  const pct = (v: number) => String(Math.max(40, Math.min(100, v)) / 100)
  root.setProperty('--panel-alpha', surface === 'desktop' ? pct(a.windowOpacity) : surface === 'overlay' ? pct(a.overlayOpacity) : '1')

  if (surface === 'desktop') {
    const decor = decorAt(Math.max(25, Math.min(300, a.decorStrength ?? 100)) / 100)
    // glass panels: see-through (unless you set your own panel opacity) and blurred
    const glass = a.glass !== false && !theme.flat
    cls.toggle('lg-glass', glass)
    if (glass && a.windowOpacity >= 100) root.setProperty('--panel-alpha', '0.62')
    // the theme's motif in the corner of each glass panel (its first pattern layer)
    const motifDecor = a.windowBg === 'theme' && a.decorations && theme.decor ? decor[theme.decor] : undefined
    const motifIdx = motifDecor ? splitLayers(motifDecor.image).findIndex(l => l.startsWith('url(')) : -1
    if (motifDecor && motifIdx >= 0) {
      root.setProperty('--theme-motif', splitLayers(motifDecor.image)[motifIdx])
      root.setProperty('--theme-motif-size', splitLayers(motifDecor.size)[motifIdx] ?? 'auto')
      cls.add('lg-motif')
    } else {
      cls.remove('lg-motif')
    }
    const base = a.windowBg === 'color' && isValidColor(a.windowBgColor) ? a.windowBgColor : theme.windowBg
    root.setProperty('--window-bg', base)
    root.setProperty('--window-bg-size', 'cover')
    if (a.windowBg === 'image' && /^[0-9a-f]{32}\.(png|jpe?g|webp|gif)$/i.test(a.windowBgImage)) {
      const dim = Math.max(0, Math.min(90, a.windowBgDim)) / 100
      // file name comes from our own uploads route (hash + extension); quoted and encoded
      const url = `/uploads/${encodeURIComponent(a.windowBgImage)}`
      root.setProperty('--window-bg-image', `linear-gradient(rgba(0,0,0,${dim}), rgba(0,0,0,${dim})), url("${url}")`)
    } else if (a.windowBg === 'theme' && a.decorations && theme.decor && decor[theme.decor]) {
      const d = decor[theme.decor]
      const images = splitLayers(d.image)
      const sizes = splitLayers(d.size)
      // Animations: Full: the drifting layer moves on its own layer (html.lg-drift, motion.css)
      if (d.drift && motion === 'full' && images[d.drift.layer]) {
        const [tile] = images.splice(d.drift.layer, 1)
        const [tileSize] = sizes.splice(d.drift.layer, 1)
        root.setProperty('--decor-tile', tile)
        root.setProperty('--decor-tile-size', tileSize)
        root.setProperty('--decor-dx', `${d.drift.dx}px`)
        root.setProperty('--decor-dy', `${d.drift.dy}px`)
        root.setProperty('--decor-pad', `${Math.max(Math.abs(d.drift.dx), Math.abs(d.drift.dy))}px`)
        root.setProperty('--decor-seconds', `${d.drift.seconds}s`)
        cls.add('lg-drift')
      } else {
        cls.remove('lg-drift')
      }
      root.setProperty('--window-bg-image', images.length ? images.join(', ') : 'none')
      root.setProperty('--window-bg-size', sizes.length ? sizes.join(', ') : 'cover')
      // themes overhaul: a second layer of its own (banners that sway, a glow that
      // breathes). Drawn in every Animations setting, moves only on Full (motion.css)
      if (d.ambient) {
        root.setProperty('--decor-ambient', d.ambient.image)
        root.setProperty('--decor-ambient-size', d.ambient.size)
        root.setProperty('--decor-ambient-pos', d.ambient.position)
        root.setProperty('--decor-ambient-repeat', d.ambient.repeat ?? 'repeat')
        cls.add('lg-ambient', `lg-ambient-${d.ambient.kind}`)
      }
    } else {
      root.setProperty('--window-bg-image', 'none')
    }
    if (!(a.windowBg === 'theme' && a.decorations && theme.decor && decor[theme.decor]?.drift && motion === 'full')) cls.remove('lg-drift')
  }
}
