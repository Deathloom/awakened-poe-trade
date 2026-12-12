// Deathloom fork (app review wave R3, 1 Dec 2026): the settings pages in five
// named groups, shared by Settings in the Orbhoarder window and the overlay's
// Settings, plus a search over every page's text (each page's source is loaded
// only when you first type in the search box).
import type { Component } from 'vue'
import SettingsHotkeys from './hotkeys.vue'
import SettingsChat from './chat.vue'
import SettingsGeneral from './general.vue'
import SettingsAbout from './about.vue'
import SettingsPricecheck from '../price-check/settings-price-check.vue'
import SettingsDebug from './debug.vue'
import SettingsMaps from '../map-check/settings-maps.vue'
import SettingsPob from './pob.vue'
import SettingsAppearance from './appearance.vue'
import SettingsTools from './tools.vue'
import SettingsPanels from './panels.vue'
import SettingsSwitchboard from './switchboard.vue'
import SettingsLootFilter from './loot-filter.vue'
import SettingsCallouts from './callouts.vue'
import SettingsCredits from './credits.vue'
import SettingsUsage from './usage.vue'
import { movedSettingsPage, pageMatches, pageText } from './settings-search'

export interface SettingsPage {
  id: string
  component: Component
  // source file (search reads its text)
  src: string
  // words the page's text doesn't say but people search for
  keywords: string
}
export interface SettingsGroup { title: string, pages: SettingsPage[] }

export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    title: 'Game and builds',
    pages: [
      { id: 'general', component: SettingsGeneral, src: './general.vue', keywords: 'game poe1 poe2 path of exile 2 league language client.txt folder window title overlay startup' },
      { id: 'pob', component: SettingsPob, src: './pob.vue', keywords: 'path of building pob builds folder import character impact headless' },
      { id: 'hotkeys', component: SettingsHotkeys, src: './hotkeys.vue', keywords: 'keys shortcut keyboard ctrl alt shift space price check hotkey item info wiki poedb craft of exile find in stash' },
      { id: 'switchboard', component: SettingsSwitchboard, src: './switchboard.vue', keywords: 'modules turn off disable tools presets mapper levelling leveling trader price check only clicks stuck mouse safety' }
    ]
  },
  {
    title: 'Look and panels',
    pages: [
      { id: 'appearance', component: SettingsAppearance, src: './appearance.vue', keywords: 'theme colour color font text size background accessibility colour-blind contrast look' },
      { id: 'panels', component: SettingsPanels, src: './panels.vue', keywords: 'where panels show overlay in game hud window all tab layout presets positions monitor resolution reset' }
    ]
  },
  {
    title: 'Checks over the game',
    pages: [
      { id: 'price', component: SettingsPricecheck, src: '../price-check/settings-price-check.vue', keywords: 'price check trade listings poe.ninja instant card bulk exchange' },
      { id: 'maps', component: SettingsMaps, src: '../map-check/settings-maps.vue', keywords: 'map mods waystone warn dangerous mapping' },
      { id: 'filter', component: SettingsLootFilter, src: './loot-filter.vue', keywords: 'loot filter neversink filterblade add-on shopping' }
    ]
  },
  {
    title: 'Alerts and chat',
    pages: [
      { id: 'chat', component: SettingsChat, src: './chat.vue', keywords: 'chat commands whisper hideout macro chat buttons copy send trade companion' },
      { id: 'callouts', component: SettingsCallouts, src: './callouts.vue', keywords: 'spoken voice text to speech tts sound alert chime bell beep mute' }
    ]
  },
  {
    title: 'Tools and about',
    pages: [
      { id: 'tools', component: SettingsTools, src: './tools.vue', keywords: 'backup restore diagnostics phone qr speed crashes tray' },
      { id: 'debug', component: SettingsDebug, src: './debug.vue', keywords: 'debug log developer' },
      { id: 'usage', component: SettingsUsage, src: './usage.vue', keywords: 'usage stats statistics tab use most used counts privacy local' },
      { id: 'about', component: SettingsAbout, src: './about.vue', keywords: 'version update help tour whats new setup guide licence' },
      { id: 'credits', component: SettingsCredits, src: './credits.vue', keywords: 'credits licence license copyright attribution mit wiki neversink repoe ggg grinding gear path of building poe.ninja exiled exchange awakened sources' }
    ]
  }
]

export const SETTINGS_PAGES = SETTINGS_GROUPS.flatMap(g => g.pages)

// a page by id; a page that went away opens where its settings are now
export function findSettingsPage (id: string): SettingsPage | undefined {
  return SETTINGS_PAGES.find(p => p.id === movedSettingsPage(id))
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
    let src = ''
    try { src = await SOURCES[p.src]?.() ?? '' } catch {}
    return [p.id, pageText(src, translate)] as const
  })).then(list => new Map(list))
  return texts
}

export { pageMatches }
