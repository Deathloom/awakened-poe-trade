// Deathloom fork (themes overhaul, Dec 2026): one theme for every league, for each
// game on its own. Settings → Appearance → "Match the current league" picks the
// theme whose game is the game being played and whose pattern matches the league
// in Settings → General (Standard, hardcore and SSF variants included). A PoE1
// league never picks a PoE2 theme or the other way round.
//
// Adding the next league (see DEVELOPING.md, "Adding a league theme"):
//   1. add its id to LeagueThemeId and a record to LEAGUE_THEME_RECORDS
//      (copy the one above it, change name, colours, tokens and decor);
//   2. add one line to LEAGUE_THEMES (newest last for its game);
//   3. optional: draw its background in theme-decor.ts under the same decor id.
// Older league themes stay, so anyone who picked one keeps it.
import type { Game } from '@ipc/game'
import type { Theme } from './types'

export type LeagueThemeId = 'covens' | 'conquerors'

export interface LeagueTheme {
  game: Game
  // league name as players say it, and the game version it came with
  league: string
  version: string
  // matches the league id from the trade site, e.g. "Covens", "Hardcore Covens", "SSF Covens"
  match: RegExp
  theme: LeagueThemeId
}

export const LEAGUE_THEME_RECORDS: Record<LeagueThemeId, Theme> = {
  // PoE1 3.30 Covens of Umbra: night violet ground, hex green accent, moonlit motes
  covens: {
    name: 'Covens of Umbra (witch violet and hex green)',
    group: 'league',
    game: 'poe1',
    gray: ['#f7f5fa', '#ebe6f2', '#d6cde5', '#b8aacd', '#9a8bb1', '#6c5f84', '#453c58', '#271f35', '#160f20'],
    accent: '#7ddf64',
    windowBg: '#0d0914',
    font: 'system',
    style: 'clean relic g1 covens',
    decor: 'covens',
    flat: true,
    tokens: { line: '#a88ad8', alt: '#7ddf64', glint: '#ece4fb', heading: 'poe-sc' }
  },
  // PoE2 1.0 Conquerors of Wraeclast (11 Dec 2026): siege stone, war banner red,
  // brass trim; banners sway along the top, a castle wall along the bottom
  conquerors: {
    name: 'Conquerors of Wraeclast (siege stone, banner red and brass)',
    group: 'league',
    game: 'poe2',
    gray: ['#f1f2f3', '#dfe1e3', '#c4c8cc', '#a0a6ad', '#7c838b', '#555b62', '#34383d', '#1e2124', '#121416'],
    accent: '#d9503e',
    windowBg: '#0b0c0d',
    font: 'system',
    style: 'clean relic g2 conquerors',
    decor: 'conquerors',
    flat: true,
    tokens: { line: '#c29d52', alt: '#d9503e', glint: '#f3dca0', heading: 'poe-sc' }
  }
}

// newest last for each game; the last one of a game is that game's current league
export const LEAGUE_THEMES: LeagueTheme[] = [
  { game: 'poe1', league: 'Covens of Umbra', version: '3.30', match: /\bcovens\b/i, theme: 'covens' },
  { game: 'poe2', league: 'Conquerors of Wraeclast', version: '1.0', match: /\bconquerors\b/i, theme: 'conquerors' }
]
