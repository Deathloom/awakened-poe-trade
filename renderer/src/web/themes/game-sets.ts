// Deathloom fork (themes overhaul, Dec 2026): a theme set for each game.
// PoE1: grittier, warm metals and blood (bronze, old gold, oxblood, soot).
// PoE2: colder, steel and stone with ember or teal light.
// All framed themes build on Clean (readable base) plus the shared "relic" frame
// (theme-decor.css) and a per-game touch: g1 = riveted bronze, g2 = chamfered steel.
// Solid (flat) panels so text never sits on a see-through background; the motion
// lives in the window background around the panels (theme-decor.ts).
// Every colour pair is checked for contrast by tests/appearance-themes.test.mjs.
import type { Theme } from './types'

export type GameSetThemeId =
  'reliquary' | 'bloodbound' | 'ashforge' | 'bonechapel' |
  'ogham' | 'vaaljade' | 'frostforged' | 'stormiron'

export const GAME_SET_THEMES: Record<GameSetThemeId, Theme> = {
  // ── PoE1 ────────────────────────────────────────────────────────────────
  reliquary: {
    name: 'Reliquary (bronze and old gold)',
    group: 'poe1',
    game: 'poe1',
    gray: ['#f6efe2', '#e9dcc4', '#d3c19f', '#b19c78', '#8a775a', '#5f5140', '#3a3127', '#211c16', '#14110d'],
    accent: '#d1a04a',
    windowBg: '#0d0b08',
    font: 'system',
    style: 'clean relic g1',
    decor: 'reliquary',
    flat: true,
    tokens: { line: '#b8873f', alt: '#a33b2f', glint: '#f0d28c', heading: 'poe-sc' }
  },
  bloodbound: {
    name: 'Blood altar (oxblood and iron)',
    group: 'poe1',
    game: 'poe1',
    gray: ['#f7eeec', '#ead8d4', '#d4b8b2', '#b3918a', '#93716b', '#614643', '#3b2a29', '#221817', '#150e0e'],
    accent: '#d64a3e',
    windowBg: '#0e0808',
    font: 'system',
    style: 'clean relic g1',
    decor: 'bloodbound',
    flat: true,
    tokens: { line: '#d0685a', alt: '#8f9aa3', glint: '#f6c3b6', heading: 'poe-sc' }
  },
  ashforge: {
    name: 'Forge ash (soot, copper and live coals)',
    group: 'poe1',
    game: 'poe1',
    gray: ['#f3f1ee', '#e3dfd9', '#cbc5bc', '#a9a197', '#857d72', '#5b554d', '#37332e', '#201e1b', '#131210'],
    accent: '#e0823a',
    windowBg: '#0c0b0a',
    font: 'system',
    style: 'clean relic g1',
    decor: 'ashforge',
    flat: true,
    tokens: { line: '#c27a3e', alt: '#e8b04f', glint: '#ffd59a', heading: 'poe-sc' }
  },
  bonechapel: {
    name: 'Bone chapel (ivory and candle gold)',
    group: 'poe1',
    game: 'poe1',
    gray: ['#faf7f0', '#eee8da', '#dbd2bd', '#bcb197', '#978d74', '#686150', '#403c32', '#25231d', '#161512'],
    accent: '#e6d3a3',
    windowBg: '#0e0d0b',
    font: 'system',
    style: 'clean relic g1',
    decor: 'bonechapel',
    flat: true,
    tokens: { line: '#cbb98a', alt: '#b84a36', glint: '#fff6dc', heading: 'poe-sc' }
  },
  // ── PoE2 ────────────────────────────────────────────────────────────────
  ogham: {
    name: 'Ogham steel (cold iron and ember)',
    group: 'poe2',
    game: 'poe2',
    gray: ['#f1f4f7', '#dfe5eb', '#c5cfd9', '#a1aebb', '#7d8a98', '#55606c', '#333b44', '#1d2229', '#111419'],
    accent: '#e8803f',
    windowBg: '#0a0c0f',
    font: 'system',
    style: 'clean relic g2',
    decor: 'ogham',
    flat: true,
    tokens: { line: '#8ea4b8', alt: '#5c86a8', glint: '#dbe8f4', heading: 'poe' }
  },
  vaaljade: {
    name: 'Vaal jade (teal stone and bronze)',
    group: 'poe2',
    game: 'poe2',
    gray: ['#eef6f5', '#d9ebe8', '#bcd7d2', '#94b8b2', '#6f958f', '#4b6965', '#2d413f', '#192624', '#0f1716'],
    accent: '#3fc0ad',
    windowBg: '#08100f',
    font: 'system',
    style: 'clean relic g2',
    decor: 'vaaljade',
    flat: true,
    tokens: { line: '#4aae9f', alt: '#c99a52', glint: '#c4f3ea', heading: 'poe' }
  },
  frostforged: {
    name: 'Frostforged (ice and silver)',
    group: 'poe2',
    game: 'poe2',
    gray: ['#f2f7fb', '#e0ebf4', '#c6d7e6', '#a2b9cf', '#7d95ad', '#566b80', '#344353', '#1d2733', '#11171f'],
    accent: '#8fd0f0',
    windowBg: '#0a0f15',
    font: 'system',
    style: 'clean relic g2',
    decor: 'frostforged',
    flat: true,
    tokens: { line: '#9bb6cf', alt: '#6fb6e0', glint: '#eef8ff', heading: 'poe' }
  },
  stormiron: {
    name: 'Storm iron (slate and lightning blue)',
    group: 'poe2',
    game: 'poe2',
    gray: ['#f3f3f7', '#e2e2eb', '#c9c9d6', '#a7a7b8', '#838396', '#5b5b6c', '#373744', '#202028', '#131318'],
    accent: '#7fb2ff',
    windowBg: '#0b0b0f',
    font: 'system',
    style: 'clean relic g2',
    decor: 'stormiron',
    flat: true,
    tokens: { line: '#8b9cc4', alt: '#b49cff', glint: '#e6eeff', heading: 'poe' }
  }
}
