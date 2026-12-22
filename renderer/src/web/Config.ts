import { reactive as deepReactive, shallowRef, toRaw } from 'vue'
import isDeepEqual from 'fast-deep-equal'
import { Host } from '@/web/background/IPC'
import { HostConfig, ShortcutAction, PobConfig, PobHudConfig } from '@ipc/types'
import { asGame, asGameMode, isPoe2Path, pathForGame, POE1_ONLY_PANELS, type Game, type GameMode } from '@ipc/game'
import { IS_HUD, IS_DESKTOP, IS_DESKTOP2 } from './hud/is-hud'
import { applyAppearance, defaultAppearance, upgradeAppearance, type AppearanceConfig } from './appearance'
import type * as widget from './overlay/widgets'
import type { StashSearchWidget } from './stash-search/widget'
import type { SavedSearchString } from '@ipc/types'
import type { ItemCheckWidget } from './item-check/widget'
import type { ItemSearchWidget } from './item-search/widget'
// review item 8: the specs only, not the widget components (they stay in the overlay's chunk)
import { defaultWidgets } from './overlay/widget-specs'
import { PANEL_WIDGET_TYPES } from './desktop/panel-defs'
import type { QuickWhisper } from './companion/quick-whispers'
import { setStorageGame } from './game-storage'
import { filterActions, moduleOn, upgradeModulesOff, type ModuleId } from './settings/modules'
import { sheetKeyAfterClash } from './overlay/hotkey-sheet'
import { DEFAULT_PALETTE_KEY } from './palette/palette-index'
import { NEW_SETTINGS_SHARED_WINDOW, savedSharedWindow } from './hud/shared-window'

// Deathloom fork (W15)
// 12 Dec 2026: was Ctrl + Alt + Space, which Claude's own hotkey takes. Only people who
// never set this key themselves (clicksBackKey undefined) move to the new default.
export const DEFAULT_CLICKS_BACK_KEY = 'Ctrl + Alt + X'
export function moduleEnabled (id: ModuleId): boolean {
  return moduleOn(_config.value?.pob?.modulesOff, id)
}

const _config = shallowRef<Config | null>(null)
let _lastSavedConfig: Config | null = null

export function AppConfig (): Config
export function AppConfig<T extends widget.Widget> (type: string): T | undefined
export function AppConfig (type?: string) {
  if (!type) {
    return _config.value!
  } else {
    return _config.value!.widgets.find(w => w.wmType === type)
  }
}

export function updateConfig (updates: Config) {
  _config.value = deepReactive(JSON.parse(JSON.stringify(updates)))
  // Deathloom fork (wave 6): PoE1 / PoE2 keep their own stored lists
  setStorageGame(asGame(_config.value!.game))
  document.documentElement.style.fontSize = `${_config.value!.fontSize}px`
  applyAppearance(surfaceAppearance(_config.value!), IS_HUD ? 'hud' : IS_DESKTOP ? 'desktop' : 'overlay', _config.value!.leagueId)
}

// Deathloom fork: the second Orbhoarder window may have its own look
export function surfaceAppearance (cfg: Config): AppearanceConfig {
  return (IS_DESKTOP2 && cfg.window2Appearance) ? cfg.window2Appearance : cfg.appearance
}

export function saveConfig (opts?: { isTemporary?: boolean, force?: boolean }) {
  // Deathloom fork: the HUD window only reads settings; the overlay owns them
  if (IS_HUD) return
  const rawConfig = toRaw(_config.value!)
  // force (review 12 Dec 2026): a game switch is saved even while Settings is open,
  // so the other windows don't keep (and push back) the old game
  if (!opts?.force && rawConfig.widgets.some(w => w.wmZorder === 'exclusive' && w.wmWants === 'show')) {
    return
  }

  if (!isDeepEqual(rawConfig, _lastSavedConfig)) {
    _lastSavedConfig = JSON.parse(JSON.stringify(rawConfig))
    Host.sendEvent({
      name: 'CLIENT->MAIN::save-config',
      payload: {
        contents: JSON.stringify(AppConfig()),
        isTemporary: opts?.isTemporary ?? false
      }
    })
  }
}

export function pushHostConfig () {
  // Deathloom fork: only the overlay window tells main about settings
  if (IS_HUD) return
  Host.sendEvent({
    name: 'CLIENT->MAIN::update-host-config',
    payload: getConfigForHost()
  })
}

export async function initConfig () {
  Host.onEvent('MAIN->CLIENT::config-changed', (e) => {
    _lastSavedConfig = JSON.parse(e.contents) // should be a deep copy
    updateConfig(JSON.parse(e.contents))
  })

  const contents = await Host.getConfig()
  if (!contents) {
    updateConfig(defaultConfig())
    return
  }

  let config: Config
  try {
    config = JSON.parse(contents)
  } catch {
    updateConfig(defaultConfig())
    saveConfig({ isTemporary: true })
    return

    // TODO
    // dialog.showErrorBox(
    //   'Orbhoarder - Incompatible configuration',
    //   // ----------------------
    //   'You are trying to use an older version of Orbhoarder with a newer incompatible configuration file.\n' +
    //   'You need to install the latest version to continue using it.'
    // )
  }

  updateConfig(upgradeConfig(config))
}

export function poeWebApi () {
  const { language, useIntlSite } = AppConfig()
  if (useIntlSite) {
    return 'www.pathofexile.com'
  }
  switch (language) {
    case 'en': return 'www.pathofexile.com'
    case 'ru': return 'ru.pathofexile.com'
    case 'cmn-Hant': return 'pathofexile.tw'
    case 'ko': return 'poe.kakaogames.com'
  }
}

export interface Config {
  configVersion: number
  leagueId?: string
  // Deathloom fork: PoE2 mode. Which game, and the league last picked in each
  game: Game
  // wave 6: Auto follows the focused game window; poe1 / poe2 pin one
  gameMode: GameMode
  leagueIdByGame?: Partial<Record<Game, string>>
  overlayKey: string
  overlayBackground: string
  overlayBackgroundClose: boolean
  restoreClipboard: boolean
  commands: Array<{
    text: string
    hotkey: string | null
    send: boolean
  }>
  clientLog: string | null
  gameConfig: string | null
  // Deathloom fork: PoE2's own Client.txt / poe2_production_Config.ini (empty = find it)
  clientLogPoe2: string | null
  gameConfigPoe2: string | null
  windowTitle: string
  logKeys: boolean
  accountName: string
  stashScroll: boolean
  language: 'en' | 'ru' | 'cmn-Hant' | 'ko'
  realm: 'pc-ggg' | 'pc-garena'
  useIntlSite: boolean
  widgets: widget.Widget[]
  fontSize: number
  // Deathloom fork (idea 33): text size of the cards over the game, px; 0 = same as fontSize
  cardFontSize?: number
  // idea 30: how see-through each card over the game is, by panel type, in % (100 = solid)
  cardOpacity?: Record<string, number>
  showAttachNotification: boolean
  // Deathloom fork: Path of Building build impact
  pob: PobConfig
  // Deathloom fork: Settings → Appearance
  appearance: AppearanceConfig
  // Deathloom fork: second Orbhoarder window's own look (absent = same as above)
  window2Appearance?: AppearanceConfig
  // Deathloom fork: your own chat buttons in the trade companion (companion/quick-whispers.ts)
  quickWhispers?: QuickWhisper[]
}

export const defaultConfig = (): Config => ({
  configVersion: 18,
  game: 'poe1',
  gameMode: 'auto',
  overlayKey: 'Shift + Space',
  overlayBackground: 'rgba(129, 139, 149, 0.15)',
  overlayBackgroundClose: true,
  restoreClipboard: false,
  showAttachNotification: true,
  pob: defaultPobConfig(),
  appearance: defaultAppearance(),
  commands: [{
    text: '/hideout',
    hotkey: 'F5',
    send: true
  }, {
    text: '/exit',
    hotkey: 'F9',
    send: true
  }, {
    text: '@last ty',
    hotkey: null,
    send: true
  }, {
    text: '/invite @last',
    hotkey: null,
    send: true
  }, {
    text: '/tradewith @last',
    hotkey: null,
    send: true
  }, {
    text: '/hideout @last',
    hotkey: null,
    send: true
  }],
  clientLog: null,
  gameConfig: null,
  clientLogPoe2: null,
  gameConfigPoe2: null,
  windowTitle: 'Path of Exile',
  logKeys: false,
  accountName: '',
  stashScroll: true,
  language: 'en',
  realm: 'pc-ggg',
  useIntlSite: false,
  fontSize: 16,
  widgets: defaultWidgets()
})

function upgradeConfig (_config: Config): Config {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const config = _config as Omit<Config, 'widgets'> & { widgets: Array<Record<string, any>> }

  if (config.configVersion < 3) {
    config.widgets.push({
      ...defaultConfig().widgets.find(w => w.wmType === 'image-strip')!,
      wmId: Math.max(0, ...config.widgets.map(_ => _.wmId)) + 1,
      wmZorder: null
    })

    config.widgets.push({
      ...defaultConfig().widgets.find(w => w.wmType === 'delve-grid')!,
      wmId: Math.max(0, ...config.widgets.map(_ => _.wmId)) + 1,
      wmZorder: null
    })

    config.widgets.find(w => w.wmType === 'menu')!
      .alwaysShow = false

    config.configVersion = 3
  }

  if (config.configVersion < 4) {
    config.widgets.find(w => w.wmType === 'price-check')!
      .chaosPriceThreshold = 0.05

    const mapCheck = config.widgets.find(w => w.wmType === 'map-check')!
    ;(mapCheck as any).selectedStats.forEach((e: any) => {
      e.matcher = e.matchRef
      e.matchRef = undefined
    })

    {
      const widgets = config.widgets.filter(w => w.wmType === 'image-strip')!
      widgets.forEach((imgStrip: any) => {
        imgStrip.images.forEach((e: any, idx: number) => {
          e.id = idx
        })
      })
    }

    config.configVersion = 4
  }

  if (config.configVersion < 5) {
    config.commands.forEach(cmd => {
      cmd.send = true
    })

    config.configVersion = 5
  }

  if (config.configVersion < 6) {
    config.widgets.find(w => w.wmType === 'price-check')!
      .showRateLimitState = ((config as any).logLevel === 'debug')
    config.widgets.find(w => w.wmType === 'price-check')!
      .apiLatencySeconds = 2

    config.configVersion = 6
  }

  if (config.configVersion < 7) {
    const mapCheck = config.widgets.find(w => w.wmType === 'map-check')!
    mapCheck.wmType = 'item-check'
    mapCheck.maps = { selectedStats: mapCheck.selectedStats }
    mapCheck.selectedStats = undefined

    ;(config as any).itemCheckKey = (config as any).mapCheckKey || null
    ;(config as any).mapCheckKey = undefined

    config.configVersion = 7
  }

  if (config.configVersion < 8) {
    const itemCheck = config.widgets.find(w => w.wmType === 'item-check')!
    ;(itemCheck as ItemCheckWidget).maps.showNewStats = false
    itemCheck.maps.selectedStats = (itemCheck as ItemCheckWidget).maps.selectedStats.map(entry => ({
      matcher: entry.matcher,
      decision:
        (entry as any).valueDanger ? 'danger'
          : (entry as any).valueWarning ? 'warning'
              : (entry as any).valueDesirable ? 'desirable'
                  : 'seen'
    }))

    config.configVersion = 8
  }

  if (config.configVersion < 9) {
    config.widgets.find(w => w.wmType === 'price-check')!
      .collapseListings = 'api'

    config.widgets.find(w => w.wmType === 'price-check')!
      .smartInitialSearch = true
    config.widgets.find(w => w.wmType === 'price-check')!
      .lockedInitialSearch = true

    config.widgets.find(w => w.wmType === 'price-check')!
      .activateStockFilter = false

    config.configVersion = 9
  }

  if (config.configVersion < 10) {
    config.widgets.push({
      ...defaultConfig().widgets.find(w => w.wmType === 'settings')!,
      wmId: Math.max(0, ...config.widgets.map(_ => _.wmId)) + 1
    })

    const priceCheck = config.widgets.find(w => w.wmType === 'price-check')!
    priceCheck.hotkey = (config as any).priceCheckKey
    priceCheck.hotkeyHold = (config as any).priceCheckKeyHold
    priceCheck.hotkeyLocked = (config as any).priceCheckLocked
    priceCheck.showSeller = (config as any).showSeller
    priceCheck.searchStatRange = (config as any).searchStatRange
    priceCheck.showCursor = (config as any).priceCheckShowCursor

    if (priceCheck.chaosPriceThreshold === 0.05) {
      priceCheck.chaosPriceThreshold = 0
    }

    config.configVersion = 10
  }

  if (config.configVersion < 11) {
    config.widgets.find(w => w.wmType === 'price-check')!
      .requestPricePrediction = false

    config.configVersion = 11
  }

  if (config.configVersion < 12) {
    const afterSettings = config.widgets.findIndex(w => w.wmType === 'settings')
    config.widgets.splice(afterSettings + 1, 0, {
      ...defaultConfig().widgets.find(w => w.wmType === 'item-search')!,
      wmWants: 'show',
      wmId: Math.max(0, ...config.widgets.map(_ => _.wmId)) + 1
    })

    config.realm = 'pc-ggg'
    if (config.language === 'zh_TW' as string) {
      config.language = 'cmn-Hant'
    }

    config.configVersion = 12
  }

  if (config.configVersion < 13) {
    config.showAttachNotification = true

    config.configVersion = 13
  }

  if (config.configVersion < 14) {
    const imgWidgets = config.widgets.filter(w => w.wmType === 'image-strip') as widget.ImageStripWidget[]
    imgWidgets.forEach((imgStrip) => {
      imgStrip.images.forEach((e) => {
        e.url = e.url.startsWith('app-file://')
          ? e.url.slice('app-file://'.length)
          : e.url
      })
    })

    const itemCheck = config.widgets.find(w => w.wmType === 'item-check') as ItemCheckWidget
    itemCheck.wikiKey = (config as any).wikiKey
    itemCheck.poedbKey = null
    itemCheck.craftOfExileKey = (config as any).craftOfExileKey
    itemCheck.stashSearchKey = null

    config.configVersion = 14
  }

  if (config.configVersion < 15) {
    const priceCheck = config.widgets.find(w => w.wmType === 'price-check') as widget.PriceCheckWidget
    priceCheck.builtinBrowser = false

    const itemSearch = config.widgets.find(w => w.wmType === 'item-search') as ItemSearchWidget
    itemSearch.ocrGemsKey = null

    const itemCheck = config.widgets.find(w => w.wmType === 'item-check') as ItemCheckWidget
    itemCheck.maps.profile = 1
    for (const stat of itemCheck.maps.selectedStats) {
      const p1decision =
        (stat.decision === 'danger') ? 'd'
          : (stat.decision === 'warning') ? 'w'
              : (stat.decision === 'desirable') ? 'g' : 's'

      stat.decision = `${p1decision}--`
    }

    config.configVersion = 15
  }

  if (config.configVersion < 16) {
    const delve = config.widgets.find(w => w.wmType === 'delve-grid') as widget.DelveGridWidget
    delve.toggleKey = (config as any).delveGridKey

    const itemCheck = config.widgets.find(w => w.wmType === 'item-check') as ItemCheckWidget
    itemCheck.hotkey = (config as any).itemCheckKey

    if (itemCheck.maps.profile === undefined) {
      itemCheck.maps.profile = 1
      itemCheck.maps.selectedStats = []
    }

    config.configVersion = 16
  }

  if (config.logKeys === undefined) {
    config.logKeys = false
  }

  const priceCheck = config.widgets.find(w => w.wmType === 'price-check') as widget.PriceCheckWidget
  if (priceCheck.merchantOnly === undefined) {
    priceCheck.merchantOnly = true
  }
  if (priceCheck.defaultCurrency === undefined) {
    priceCheck.defaultCurrency = null
  }
  // Deathloom fork: PoE2 price check settings (Exiled Exchange 2 defaults)
  priceCheck.rememberCurrency ??= false
  priceCheck.defaultAllSelected ??= false
  priceCheck.itemHoverTooltip ??= 'keybind'
  priceCheck.alwaysShowTier ??= false
  priceCheck.coreCurrency ??= 'exalted'
  priceCheck.currencyVolume ??= 'both'
  priceCheck.rememberListingType ??= false
  priceCheck.savedAugments ??= {}
  priceCheck.instantCard ??= true
  priceCheck.claudeLink ??= false

  for (const widget of config.widgets) {
    if (widget.wmType === 'stash-search') {
      (widget as StashSearchWidget).enableHotkeys ??= true
    }
  }

  if (config.configVersion < 17) {
    for (const widget of config.widgets) {
      for (let i = 0; i < widget.wmFlags.length; ++i) {
        if (widget.wmFlags[i] === 'skip-menu') {
          widget.wmFlags[i] = 'menu::skip'
        }
      }
    }

    const itemSearch = config.widgets.find(w => w.wmType === 'item-search') as widget.Widget
    itemSearch.wmTitle = '{icon=fa-search}'
    const settings = config.widgets.find(w => w.wmType === 'settings') as widget.Widget
    settings.wmTitle = '{icon=fa-cog}'

    // make sure icon for settings comes first in the widget menu
    config.widgets.sort((a, b) => {
      if (a.wmType === 'settings') return -1
      if (b.wmType === 'settings') return 1
      return 0
    })

    config.configVersion = 17
  }

  // Deathloom fork: no configVersion bump, so upstream upgrades stay in sync
  config.game = asGame(config.game)
  config.gameMode = asGameMode(config.gameMode)
  // Deathloom fork (Dec 2026): PoE2 got its own Client.txt / config settings. A
  // PoE2 path typed into the old (shared) setting moves over once.
  config.clientLogPoe2 ??= null
  config.gameConfigPoe2 ??= null
  if (config.clientLog && isPoe2Path(config.clientLog) && !config.clientLogPoe2) {
    config.clientLogPoe2 = config.clientLog
    config.clientLog = null
  }
  if (config.gameConfig && /poe2_production_Config\.ini$/i.test(config.gameConfig) && !config.gameConfigPoe2) {
    config.gameConfigPoe2 = config.gameConfig
    config.gameConfig = null
  }
  // review item 8: one window for all pinned panels is the default for new settings
  // only; saved settings without the choice keep one window per panel
  const savedShared = savedSharedWindow(config.pob?.hud?.sharedWindow)
  config.pob ??= defaultPobConfig()
  // Deathloom fork: Settings → Appearance. Fills in new look settings and runs the
  // one-time moves to a newer default (Classic → Clean → Hoard → Match the current
  // league), only for looks still on the old default; see upgradeAppearance.
  config.appearance = upgradeAppearance(config.appearance)
  if (config.window2Appearance) config.window2Appearance = upgradeAppearance(config.window2Appearance)
  config.pob = { ...defaultPobConfig(), ...config.pob }
  config.pob.stash = { ...defaultPobConfig().stash, ...config.pob.stash }
  config.pob.hud = { ...defaultHudConfig(), ...config.pob.hud }
  config.pob.hud.sharedWindow = savedShared
  config.pob.panelKeys ??= {}
  if (typeof config.pob.hud.x === 'number' && typeof config.pob.hud.y === 'number') {
    // one HUD window per panel now: the old shared spot goes to the guide, trades below it
    const { x, y } = config.pob.hud
    config.pob.hud.pos = { ...config.pob.hud.pos, guide: { x, y }, trades: { x, y: y + 330 } }
    delete config.pob.hud.x
    delete config.pob.hud.y
  }
  config.pob.hud.pos = { ...defaultHudConfig().pos, ...config.pob.hud.pos }
  if (typeof config.pob.hud.clickThrough === 'boolean') {
    // was one setting for all panels
    const on = config.pob.hud.clickThrough
    config.pob.hud.clickThroughPanels = { ...defaultHudConfig().clickThroughPanels, guide: on, trades: on, gear: on }
    delete config.pob.hud.clickThrough
  }
  config.pob.hud.clickThroughPanels = { ...defaultHudConfig().clickThroughPanels, ...config.pob.hud.clickThroughPanels }
  if (!config.pob.hotkeysV1) {
    // one-time defaults for configs saved before these hotkeys existed
    config.pob.gearPanelKey ||= 'Ctrl + G'
    config.pob.guideKey ||= 'Ctrl + H'
    config.pob.tradesKey ||= 'Ctrl + B'
    config.pob.hotkeysV1 = true
  }
  if (!config.pob.hotkeysV2) {
    // Ctrl+P opens Path of Building (added after hotkeysV1)
    if (config.pob.openPobKey === undefined) config.pob.openPobKey = 'Ctrl + P'
    config.pob.hotkeysV2 = true
  }
  // hotkeysV4, not V3: V3 was in the defaults merged in above, so it was already
  // true on every saved config and the move never ran (fixed 16 Nov 2026)
  if (!config.pob.hotkeysV4) {
    // Deathloom fork (2026-11-16): Ctrl+T is PoE's skill 13 key (second skill bar), and
    // the overlay takes it before the game. Move the trade companion off it, unless the
    // player already chose Ctrl+B for something else.
    const used = new Set<string>([config.overlayKey, config.pob.gearPanelKey, config.pob.guideKey, config.pob.openPobKey,
      config.pob.boardKey, config.pob.boardPostKey, ...Object.values(config.pob.panelKeys ?? {}),
      ...config.commands.map(c => c.hotkey), ...(config.pob.searchStrings ?? []).map(s => s.hotkey)]
      .filter((k): k is string => typeof k === 'string'))
    if (config.pob.tradesKey === 'Ctrl + T' && !used.has('Ctrl + B')) config.pob.tradesKey = 'Ctrl + B'
    config.pob.hotkeysV4 = true
  }
  if (!config.pob.hotkeysV5) {
    // Deathloom fork (W8, 1 Dec 2026) set Ctrl+Shift+F for the loot filter here. Since the hotkey
    // consolidation (2 Dec 2026) the Check card's "Open as…" switch has it, so no key is added;
    // configs that already got Ctrl+Shift+F keep it (a Direct shortcut).
    config.pob.hotkeysV5 = true
  }
  // Deathloom fork (12 Dec 2026, review item 11): the Levelling guide got its own
  // Switchboard module; a saved list with Build off keeps the guide key off too.
  if (!config.pob.modulesV2) {
    config.pob.modulesOff = upgradeModulesOff(config.pob.modulesOff)
    config.pob.modulesV2 = true
  }
  // ===== Deathloom fork (UI review 13 Dec 2026, settings package) =====
  // Patch notes had two switches (General and Turn tools on/off → Patch notes check);
  // only the second is kept. "Off" in General moves over once.
  if (config.pob.patchNotesAlert === false) {
    config.pob.modulesOff = [...new Set([...(config.pob.modulesOff ?? []), 'patch'])]
    delete config.pob.patchNotesAlert
  }
  // ===== end settings package =====
  // Deathloom fork (12 Dec 2026): F5 / F9 left the hold-for-all-hotkeys picker (the
  // default /hideout and /exit keys); a saved one a chat command also uses goes off.
  config.pob.hotkeySheetKey = sheetKeyAfterClash(config.pob.hotkeySheetKey, config.commands.map(c => c.hotkey))
  // Deathloom fork (audit 3 Dec 2026): the old "Map scan only" / "Essence scan only" keys
  // fold into the one Scan key (map scan first, else essence scan). A key moves over when
  // the Scan key is empty; the Scan key already does what both did.
  if (config.pob.mapScanKey !== undefined || config.pob.essenceScanKey !== undefined) {
    config.pob.scanKey = config.pob.scanKey || config.pob.mapScanKey || config.pob.essenceScanKey || null
    delete config.pob.mapScanKey
    delete config.pob.essenceScanKey
  }
  // Deathloom fork (review 12 Dec 2026): the default image strip was titled "Cheat sheets"
  // with no images, next to the real Cheat sheets panel in the menu. An empty one keeps
  // its place and becomes "Image strip"; a strip you put images in keeps its title.
  for (const w of config.widgets) {
    if (w.wmType === 'image-strip' && w.wmTitle === 'Cheat sheets' && !(w.images as unknown[] | undefined)?.length) w.wmTitle = 'Image strip'
  }
  // Deathloom fork (2026-11-14): stash tracker removed (GGG rules: no login cookie in shared apps)
  config.widgets = config.widgets.filter(w => w.wmType !== 'stash-tracker')
  // Deathloom fork (2026-11-16): Stopwatch widget removed (This session has a stopwatch)
  // Deathloom fork (2026-11-16): Stash search widget replaced by the saved search
  // strings in Build panel → Notes. Its entries move there once (the upstream
  // example entries are left out unless they had a hotkey).
  if (!config.pob.searchStrings) {
    const examples = new Set(['"Pack Size: +3"', 'Reflect', '"Cannot Leech Life"', '"Cannot Leech Mana"',
      'Currency', '"Divination Card"', 'Fossil', '"Map Tier"', '"Map Device" "Rarity: Normal"', 'Tane Laboratory'])
    const moved: SavedSearchString[] = []
    for (const w of config.widgets) {
      if (w.wmType !== 'stash-search') continue
      const ss = w as StashSearchWidget
      for (const e of ss.entries ?? []) {
        if (!e.text || (examples.has(e.text) && !e.hotkey)) continue
        moved.push({ id: moved.length + 1, name: e.name || (w.wmTitle ? `${w.wmTitle}: ${e.text}` : e.text), text: e.text, hotkey: ss.enableHotkeys ? e.hotkey : null })
      }
    }
    config.pob.searchStrings = moved
  }
  config.widgets = config.widgets.filter(w => w.wmType !== 'stash-search')
  config.widgets = config.widgets.filter(w => w.wmType !== 'timer')
  // Deathloom fork (2026-11-16): Market overview is a tab of Market history. Its pin
  // and hotkey move to Market history; its overlay widget leaves the menu.
  if (config.pob.hud.overview) {
    config.pob.hud.market = true
    config.pob.hud.overview = false
  }
  if (config.pob.panelKeys?.overview) {
    if (!config.pob.panelKeys.market) config.pob.panelKeys = { ...config.pob.panelKeys, market: config.pob.panelKeys.overview }
    config.pob.panelKeys = { ...config.pob.panelKeys, overview: null }
  }
  for (const w of config.widgets) {
    if (w.wmType !== 'market-overview') continue
    w.wmWants = 'hide'
    if (!w.wmFlags.includes('menu::skip')) w.wmFlags = [...w.wmFlags, 'menu::skip']
  }
  // Deathloom fork (2026-11-16): Item search hidden from the menu (Market search shows
  // the same poe.ninja prices and who sells it). Kept in the settings for upstream merges.
  for (const w of config.widgets) {
    if (w.wmType !== 'item-search') continue
    w.wmWants = 'hide'
    if (!w.wmFlags.includes('menu::skip')) w.wmFlags = [...w.wmFlags, 'menu::skip']
  }
  if (config.pob.stash) config.pob.stash.enabled = false
  // live character data off (character-window endpoints are outside GGG's official API)
  config.pob.liveGear = false
  for (const type of ['pob-gear', 'trade-companion', 'campaign-guide', 'market-history', 'setup-guide', 'market-search', 'trade-board', 'zone-sheet', 'death-recap', 'hideout-news', 'level-ping', 'coach-card', 'essence-scan', 'tree-overlay', 'conquerors-card', ...PANEL_WIDGET_TYPES]) {
    if (!config.widgets.some(w => w.wmType === type)) {
      config.widgets.push({
        ...defaultConfig().widgets.find(w => w.wmType === type)!,
        wmId: Math.max(0, ...config.widgets.map(_ => _.wmId)) + 1
      })
    }
  }

  if (config.configVersion < 18) {
    config.useIntlSite = (config.language === 'cmn-Hant' && config.realm === 'pc-ggg')

    config.configVersion = 18
  }
  /* eslint-enable */

  return config as unknown as Config
}

export function getConfigForHost (): HostConfig {
  const actions: ShortcutAction[] = []

  const config = AppConfig()
  // review 12 Dec 2026: PoE1-only tools don't take keys while PoE2 is played
  const poe2 = config.game === 'poe2'
  const priceCheck = AppConfig('price-check') as widget.PriceCheckWidget
  if (priceCheck.hotkey) {
    actions.push({
      shortcut: `${priceCheck.hotkeyHold} + ${priceCheck.hotkey}`,
      action: { type: 'copy-item', target: 'price-check', focusOverlay: false },
      keepModKeys: true
    })
  }
  if (priceCheck.hotkeyLocked) {
    actions.push({
      shortcut: priceCheck.hotkeyLocked,
      action: { type: 'copy-item', target: 'price-check', focusOverlay: true }
    })
  }
  actions.push({
    shortcut: config.overlayKey,
    action: { type: 'toggle-overlay' },
    keepModKeys: true
  })
  const itemCheck = AppConfig('item-check') as ItemCheckWidget
  if (itemCheck.wikiKey) {
    actions.push({
      shortcut: itemCheck.wikiKey,
      action: { type: 'copy-item', target: 'open-wiki' }
    })
  }
  if (itemCheck.craftOfExileKey && !poe2) {
    actions.push({
      shortcut: itemCheck.craftOfExileKey,
      action: { type: 'copy-item', target: 'open-craft-of-exile' }
    })
  }
  if (itemCheck.poedbKey) {
    actions.push({
      shortcut: itemCheck.poedbKey,
      action: { type: 'copy-item', target: 'open-poedb' }
    })
  }
  if (itemCheck.stashSearchKey) {
    actions.push({
      shortcut: itemCheck.stashSearchKey,
      action: { type: 'copy-item', target: 'search-similar' }
    })
  }
  if (itemCheck.hotkey) {
    actions.push({
      shortcut: itemCheck.hotkey,
      action: { type: 'copy-item', target: 'item-check', focusOverlay: true }
    })
  }
  const delveGrid = AppConfig('delve-grid') as widget.DelveGridWidget
  if (delveGrid.toggleKey && !poe2) {
    actions.push({
      shortcut: delveGrid.toggleKey,
      action: { type: 'trigger-event', target: 'delve-grid' },
      keepModKeys: true
    })
  }
  // Deathloom fork: build gear panel
  if (config.pob?.gearPanelKey) {
    actions.push({
      shortcut: config.pob.gearPanelKey,
      action: { type: 'trigger-event', target: 'pob-gear' },
      keepModKeys: true
    })
  }
  // Deathloom fork: campaign guide / trade companion (toggle; pinned ones toggle in the HUD window)
  if (config.pob?.guideKey) {
    actions.push({
      shortcut: config.pob.guideKey,
      action: { type: 'trigger-event', target: 'campaign-guide' },
      keepModKeys: true
    })
  }
  // Deathloom fork: open the Path of Building window
  if (config.pob?.openPobKey) {
    actions.push({
      shortcut: config.pob.openPobKey,
      action: { type: 'trigger-event', target: 'open-pob' },
      keepModKeys: true
    })
  }
  // Deathloom fork (2 Dec 2026): passive tree over the game; the game keeps focus
  if (config.pob?.treeOverlayKey) {
    actions.push({
      shortcut: config.pob.treeOverlayKey,
      action: { type: 'trigger-event', target: 'tree-overlay' },
      keepModKeys: true
    })
  }
  // Deathloom fork (17 Dec 2026): PoE2 Conquerors card over the game; the game keeps focus
  if (config.game === 'poe2' && config.pob?.conquerorsCardKey) {
    actions.push({
      shortcut: config.pob.conquerorsCardKey,
      action: { type: 'trigger-event', target: 'conquerors-card' },
      keepModKeys: true
    })
  }
  if (config.game === 'poe2' && config.pob?.conquerorsBuiltKey) {
    actions.push({
      shortcut: config.pob.conquerorsBuiltKey,
      action: { type: 'trigger-event', target: 'conquerors-built' },
      keepModKeys: true
    })
  }
  // 22 Dec ideas #38: hide / show every card over the game (both games); the game keeps focus
  if (config.pob?.hideCardsKey) {
    actions.push({
      shortcut: config.pob.hideCardsKey,
      action: { type: 'trigger-event', target: 'hide-cards' },
      keepModKeys: true
    })
  }
  // Deathloom fork: market search / friends' board in the overlay
  if (config.pob?.marketSearchKey) {
    actions.push({
      shortcut: config.pob.marketSearchKey,
      action: { type: 'trigger-event', target: 'market-search' },
      keepModKeys: true
    })
  }
  if (config.pob?.boardKey) {
    actions.push({
      shortcut: config.pob.boardKey,
      action: { type: 'trigger-event', target: 'trade-board' },
      keepModKeys: true
    })
  }
  // Deathloom fork (W8): which loot filter rule catches the hovered item (hide / re-tier it)
  if (config.pob?.lootFilterKey) {
    actions.push({
      shortcut: config.pob.lootFilterKey,
      action: { type: 'copy-item', target: 'loot-filter', focusOverlay: true }
    })
  }
  // Deathloom fork (backlog #30): add the hovered item to the value bag (card beside the item)
  if (config.pob?.valueBagKey) {
    actions.push({
      shortcut: config.pob.valueBagKey,
      action: { type: 'copy-item', target: 'value-bag', focusOverlay: false }
    })
  }
  // Deathloom fork (hotkey consolidation): one Scan key, map scan first, else essence scan
  if (config.pob?.scanKey) {
    actions.push({
      shortcut: config.pob.scanKey,
      keepModKeys: true,
      action: { type: 'ocr-text', target: 'scan' }
    })
  }
  // Deathloom fork: post the hovered item to the friends' trade board
  if (config.pob?.boardPostKey) {
    actions.push({
      shortcut: config.pob.boardPostKey,
      action: { type: 'copy-item', target: 'board-post', focusOverlay: true }
    })
  }
  if (config.pob?.tradesKey) {
    actions.push({
      shortcut: config.pob.tradesKey,
      action: { type: 'trigger-event', target: 'trade-companion' },
      keepModKeys: true
    })
  }
  // Deathloom fork: hotkeys of the panels added in 1.0.63 (tree map, atlas, …)
  for (const [panel, key] of Object.entries(config.pob?.panelKeys ?? {})) {
    if (key && !(poe2 && POE1_ONLY_PANELS.has(panel))) {
      actions.push({
        shortcut: key,
        action: { type: 'trigger-event', target: `panel:${panel}` },
        keepModKeys: true
      })
    }
  }
  // Deathloom fork: saved search strings with a hotkey (type it into the stash / vendor search)
  for (const ss of config.pob?.searchStrings ?? []) {
    if (ss.hotkey && ss.text) {
      actions.push({ shortcut: ss.hotkey, action: { type: 'stash-search', text: ss.text } })
    }
  }
  for (const command of config.commands) {
    if (command.hotkey) {
      actions.push({
        shortcut: command.hotkey,
        action: { type: 'paste-in-chat', text: command.text, send: command.send }
      })
    }
  }
  for (const widget of config.widgets) {
    if (widget.wmType === 'stash-search') {
      const stashSearch = widget as StashSearchWidget
      if (!stashSearch.enableHotkeys) continue

      for (const entry of stashSearch.entries) {
        if (entry.hotkey) {
          actions.push({
            shortcut: entry.hotkey,
            action: { type: 'stash-search', text: entry.text }
          })
        }
      }
    } else if (widget.wmType === 'item-search' && !poe2) {
      const itemSearch = widget as ItemSearchWidget
      if (itemSearch.ocrGemsKey) {
        actions.push({
          shortcut: itemSearch.ocrGemsKey,
          keepModKeys: true,
          action: { type: 'ocr-text', target: 'heist-gems' }
        })
      }
    }
  }
  // Deathloom fork (W15): gives every click back to the game; never switched off
  // Deathloom fork (4 Dec 2026): jump to anything over the game (the window catches the key itself)
  const paletteKey = config.pob?.paletteKey === undefined ? DEFAULT_PALETTE_KEY : config.pob.paletteKey
  // a key another hotkey already has stays with that hotkey (two actions on one key register neither)
  if (paletteKey && !actions.some(a => a.shortcut === paletteKey)) {
    actions.push({ shortcut: paletteKey, action: { type: 'trigger-event', target: 'command-palette' }, keepModKeys: true })
  }
  const clicksBackKey = config.pob?.clicksBackKey === undefined ? DEFAULT_CLICKS_BACK_KEY : config.pob.clicksBackKey
  if (clicksBackKey) {
    actions.push({ shortcut: clicksBackKey, action: { type: 'clicks-back' } })
  }

  return {
    // Deathloom fork (W15): hotkeys of tools switched off in Settings → Switchboard aren't registered
    shortcuts: filterActions(actions, config.pob?.modulesOff),
    restoreClipboard: config.restoreClipboard,
    // Deathloom fork: each game's own files; PoE2 never falls back to PoE1's
    clientLog: pathForGame(config.game, config.clientLog, config.clientLogPoe2),
    gameConfig: pathForGame(config.game, config.gameConfig, config.gameConfigPoe2),
    stashScroll: config.stashScroll,
    overlayKey: config.overlayKey,
    logKeys: config.logKeys,
    windowTitle: config.windowTitle,
    language: config.language,
    game: config.game,
    gameMode: config.gameMode,
    pob: config.game === 'poe2' ? poe2HostPob(config.pob) : config.pob
  }
}

// Deathloom fork (wave 6): main gets the PoE1-only panels switched off while PoE2
// is active (no in-game panel windows; their hotkeys don't open the overlay panel).
// Settings themselves are untouched, so PoE1 gets them back as they were.
function poe2HostPob (pob: PobConfig): PobConfig {
  const hud = { ...pob.hud } as Record<string, unknown>
  const panels = { ...pob.panels } as Record<string, unknown>
  for (const p of POE1_ONLY_PANELS) {
    if (p in hud) hud[p] = false
    panels[p] = { overlay: false, window: false }
  }
  return { ...pob, hud: hud as unknown as PobConfig['hud'], panels: panels as PobConfig['panels'] }
}

export function defaultHudConfig (): PobHudConfig {
  return {
    guide: false,
    trades: false,
    gear: false,
    clickThroughPanels: { guide: false, trades: false, gear: false, tree: false, atlas: false, session: false, market: false, overview: false, cheats: false, money: false, board: false, search: false, progress: false },
    autoHideTrades: true,
    opaque: false,
    // review item 8: new settings start with one window for all pinned panels
    sharedWindow: NEW_SETTINGS_SHARED_WINDOW,
    opacity: 90,
    pos: {
      guide: { x: 10, y: 90 },
      trades: { x: 10, y: 420 },
      gear: { x: 440, y: 90 },
      tree: { x: 880, y: 90 },
      atlas: { x: 880, y: 90 },
      session: { x: 880, y: 440 },
      market: { x: 440, y: 440 },
      overview: { x: 440, y: 440 },
      cheats: { x: 880, y: 90 },
      money: { x: 880, y: 440 },
      board: { x: 440, y: 90 },
      search: { x: 440, y: 90 },
      progress: { x: 880, y: 90 }
    }
  }
}

// Deathloom fork: Path of Building build impact
export function defaultPobConfig (): PobConfig {
  return {
    // on by default: the installer bundles PoB, so it works without setup
    enabled: true,
    pobDir: '',
    buildsDir: '',
    player: '',
    liveGear: false,
    accountName: '',
    character: '',
    liveTreeAndGems: true,
    gearPanelKey: 'Ctrl + G',
    guideKey: 'Ctrl + H',
    tradesKey: 'Ctrl + B',
    hotkeysV3: true,
    hotkeysV1: true,
    openPobKey: 'Ctrl + P',
    panelKeys: {},
    hotkeysV2: true,
    hotkeysV5: true,
    loadouts: {},
    chatButtons: 'copy',
    hud: defaultHudConfig(),
    stash: { enabled: false, league: '', tabs: [] }
  }
}
