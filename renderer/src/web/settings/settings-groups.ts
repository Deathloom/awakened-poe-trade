// Deathloom fork (app review wave R3, 1 Dec 2026): the settings pages in named
// groups, shared by Settings in the Orbhoarder window and the overlay's
// Settings, plus a search over every page's text (each page's source is loaded
// only when you first type in the search box).
import type { Component } from 'vue'
import SettingsHotkeys from './hotkeys.vue'
import SettingsChat from './chat.vue'
import SettingsGeneral from './general.vue'
import SettingsAbout from './about.vue'
import SettingsPricecheck from './price-check-page.vue'
import SettingsMaps from './map-mods-page.vue'
import SettingsPob from './pob.vue'
import SettingsAppearance from './appearance.vue'
import SettingsYourData from './your-data.vue'
import SettingsTroubleshooting from './troubleshooting.vue'
import SettingsPanels from './panels.vue'
import SettingsSwitchboard from './switchboard.vue'
import SettingsLootFilter from './loot-filter.vue'
import SettingsCallouts from './callouts.vue'
import SettingsCredits from './credits.vue'
import SettingsPhone from './phone.vue'
import SettingsMilestones from '../milestones/MilestonesSettings.vue'
import { movedSettingsPage, pageMatches, pageText } from './settings-search'

export interface SettingsPage {
  id: string
  component: Component
  // source files (search reads their text)
  src: string | string[]
  // words the page's text doesn't say but people search for
  keywords: string
  // UI review 13 Dec 2026: a page for one game only. It gets that game's tag in the
  // menu and is hidden while the other game is played (the rule for every page).
  game?: 'poe1' | 'poe2'
}
export interface SettingsGroup { title: string, pages: SettingsPage[] }

// UI review 13 Dec 2026: the busy first group is split into Keys and Tools; pages are
// named for what they hold (Turn tools on/off, Map mods, Alerts and sounds…).
// Layout review 22 Dec 2026 (step 1): six groups by what you're doing. Turn tools on/off
// joins Game and builds; Items and loot (was Checks over the game); Notifications (sounds
// and the phone link, where price alerts go); Your data and help, with Backup and
// troubleshooting split into Your data (+ Tab usage stats) and Troubleshooting (+ Key
// press log). Page ids are kept; usage and debug open their new page (MOVED_PAGES).
export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    title: 'Game and builds',
    pages: [
      { id: 'general', component: SettingsGeneral, src: './general.vue', keywords: 'game poe1 poe2 path of exile 2 automatic league language realm client.txt log config folder path window title overlay background startup start with windows second window updates testing beta problem reports tips hints show tips again' },
      { id: 'pob', component: SettingsPob, src: './pob.vue', keywords: 'path of building pob builds folder player import character impact headless build planner defence drift warning max hit resist drop' },
      { id: 'switchboard', component: SettingsSwitchboard, src: './switchboard.vue', keywords: 'switchboard modules turn off disable tools presets mapper levelling leveling trader price check only clicks stuck mouse safety give clicks back patch notes check screen scans' }
    ]
  },
  {
    title: 'Keys',
    pages: [
      { id: 'hotkeys', component: SettingsHotkeys, src: './hotkeys.vue', keywords: 'keys shortcut keyboard ctrl alt shift space price check hotkey item info wiki poedb poe2db craft of exile find in stash overlay key panel keys app keys jump to anything scan delve grid' },
      { id: 'chat', component: SettingsChat, src: './chat.vue', keywords: 'chat commands whisper hideout macro chat buttons copy send whispers and ledger trade companion /hideout /exit stash search vendor search search keys' }
    ]
  },
  {
    title: 'Look and panels',
    pages: [
      { id: 'appearance', component: SettingsAppearance, src: './appearance.vue', keywords: 'theme colour color font text size background accessibility colour-blind contrast look league theme league themes poe1 themes poe2 themes classic themes seasonal large screen side by side two columns 1440p 4k wide' },
      { id: 'panels', component: SettingsPanels, src: './panels.vue', keywords: 'where panels show overlay in game hud window all tab layout presets positions monitor resolution reset pinned click through cards over the game zone cheat sheet death recap level-up card snap grid move cards line up' }
    ]
  },
  {
    title: 'Items and loot',
    pages: [
      { id: 'price', component: SettingsPricecheck, src: ['./price-check-page.vue', '../price-check/settings-price-check.vue'], keywords: 'price check trade listings poe.ninja instant card bulk exchange trade site tab trade buttons poeprices prediction currency filter stat filters checks over the game' },
      { id: 'filter', component: SettingsLootFilter, src: './loot-filter.vue', keywords: 'loot filter neversink filterblade add-on shopping hide re-tier' },
      { id: 'maps', component: SettingsMaps, src: ['./map-mods-page.vue', '../map-check/settings-maps.vue'], keywords: 'map mods map check warn dangerous mapping colour', game: 'poe1' }
    ]
  },
  {
    title: 'Notifications',
    pages: [
      { id: 'callouts', component: SettingsCallouts, src: './callouts.vue', keywords: 'spoken callouts voice text to speech tts sound alert alerts and sounds chime bell beep mute volume notifications' },
      { id: 'phone', component: SettingsPhone, src: './phone.vue', keywords: 'phone qr code wifi remote second screen other pc lan link key browser tablet price alerts' },
      { id: 'milestones', component: SettingsMilestones, src: '../milestones/MilestonesSettings.vue', keywords: 'milestones achievements discord share post level 100 maps club role claim community opt in' }
    ]
  },
  {
    title: 'Your data and help',
    pages: [
      { id: 'data', component: SettingsYourData, src: ['./your-data.vue', './tools.vue', './usage.vue'], keywords: 'backup restore settings backup before update saved data storage space full export csv excel spreadsheet ledger farming usage stats statistics tab use most used counts privacy local welcome pack' },
      { id: 'tools', component: SettingsTroubleshooting, src: ['./troubleshooting.vue', './tools.vue', './debug.vue', './DataFiles.vue'], keywords: 'data files refresh now errors this session client.txt size health check diagnostics error log speed crashes troubleshooting problem backup and troubleshooting debug log developer key press record hotkey not working' },
      { id: 'about', component: SettingsAbout, src: './about.vue', keywords: 'version update help tour whats new setup guide licence check for updates' },
      { id: 'credits', component: SettingsCredits, src: './credits.vue', keywords: 'credits licence license copyright attribution mit wiki neversink repoe ggg grinding gear path of building poe.ninja exiled exchange awakened sources' }
    ]
  }
]

export const SETTINGS_PAGES = SETTINGS_GROUPS.flatMap(g => g.pages)

// a page by id; a page that went away opens where its settings are now
export function findSettingsPage (id: string): SettingsPage | undefined {
  return SETTINGS_PAGES.find(p => p.id === movedSettingsPage(id))
}

// UI review 13 Dec 2026: the page's name in the menu (and Jump to anything)
export function settingsPageLabel (p: SettingsPage, t: (key: string) => string): string {
  return t((p.component as { name?: string }).name ?? p.id)
}

// shown in the menu while this game is played (a page for the other game is hidden)
export function settingsPageShown (p: SettingsPage, game: string | null | undefined): boolean {
  return !p.game || p.game === (game === 'poe2' ? 'poe2' : 'poe1')
}

// each page's .vue source as text, loaded on first search
const SOURCES = import.meta.glob([
  './*.vue',
  '../price-check/settings-price-check.vue',
  '../map-check/settings-maps.vue'
], { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>

let texts: Promise<Map<string, string>> | null = null
export function loadSearchTexts (translate: (key: string) => string): Promise<Map<string, string>> {
  texts ??= Promise.all(SETTINGS_PAGES.map(async (p) => {
    const files = Array.isArray(p.src) ? p.src : [p.src]
    const text = await Promise.all(files.map(async (f) => {
      try { return pageText(await SOURCES[f]?.() ?? '', translate) } catch { return '' }
    }))
    return [p.id, text.join(' ')] as const
  })).then(list => new Map(list))
  return texts
}

// idea 31: each page's raw .vue source, to find which page a changed setting is on
let raw: Promise<Map<string, string>> | null = null
export function loadPageSources (): Promise<Map<string, string>> {
  raw ??= Promise.all(SETTINGS_PAGES.map(async (p) => {
    const files = Array.isArray(p.src) ? p.src : [p.src]
    const text = await Promise.all(files.map(async (f) => {
      try { return await SOURCES[f]?.() ?? '' } catch { return '' }
    }))
    return [p.id, text.join('\n')] as const
  })).then(list => new Map(list))
  return raw
}

export { pageMatches }
