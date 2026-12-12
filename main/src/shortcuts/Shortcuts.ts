import { screen, globalShortcut } from 'electron'
import { uIOhook, UiohookKey, UiohookWheelEvent } from 'uiohook-napi'
import { isModKey, KeyToElectron, mergeTwoHotkeys } from '../../../ipc/KeyToCode'
import { typeInChat, stashSearch } from './text-box'
import { WidgetAreaTracker } from '../windowing/WidgetAreaTracker'
import { HostClipboard } from './HostClipboard'
import { OcrWorker } from '../vision/link-main'
import { looksLikeMapTooltip } from '../../../ipc/check-route'
import type { ShortcutAction, HudPanel } from '../../../ipc/types'

// Deathloom fork: Orbhoarder window tab for a panel that's in neither the overlay nor in game
const WINDOW_VIEW: Record<string, string> = {
  gear: 'build', guide: 'levelling', trades: 'trades', search: 'search', board: 'board', tree: 'build', atlas: 'atlas', session: 'session', market: 'market', overview: 'market', cheats: 'reference', money: 'profit', progress: 'progress'
}
const EXTRA = new Set(['tree', 'atlas', 'session', 'market', 'overview', 'cheats', 'money', 'progress'])
import type { Logger } from '../RemoteLogger'
import type { HudWindow } from '../windowing/HudWindow'
import type { OverlayWindow } from '../windowing/OverlayWindow'
import type { GameWindow } from '../windowing/GameWindow'
import type { GameConfig } from '../host-files/GameConfig'
import type { ServerEvents } from '../server'

type UiohookKeyT = keyof typeof UiohookKey
const UiohookToName = Object.fromEntries(Object.entries(UiohookKey).map(([k, v]) => ([v, k])))

export class Shortcuts {
  private actions: ShortcutAction[] = []
  private stashScroll = false
  private logKeys = false
  // Deathloom fork (backlog #6): held (no modifiers) over the game, shows every hotkey
  private _sheetKey: string | null = null
  get sheetKey () { return this._sheetKey }
  set sheetKey (key: string | null) {
    // a changed or removed key: close the card now (its keyup would no longer match)
    if (key !== this._sheetKey) this.sheetCancel()
    this._sheetKey = key
  }
  private sheetTimer: ReturnType<typeof setTimeout> | undefined
  private sheetShown = false
  // Deathloom fork (backlog #8): for the health check
  private hotkeysTaken: string[] = []
  private hotkeysReserved: string[] = []
  private hotkeysTried = false
  private areaTracker: WidgetAreaTracker
  private clipboard: HostClipboard
  // Deathloom fork: set by main once the HUD window exists
  hud?: HudWindow
  // Deathloom fork: opens the Path of Building window (tray's "Open Path of Building")
  openPob?: () => void
  // told after each hotkey registration which keys another program holds
  // (12 Dec 2026: a notice on that key, not an error in the log banner)
  onHotkeysTaken?: (keys: string[]) => void

  static async create (
    logger: Logger,
    overlay: OverlayWindow,
    poeWindow: GameWindow,
    gameConfig: GameConfig,
    server: ServerEvents
  ) {
    const ocrWorker = await OcrWorker.create()
    const shortcuts = new Shortcuts(logger, overlay, poeWindow, gameConfig, server, ocrWorker)
    return shortcuts
  }

  private constructor (
    private logger: Logger,
    private overlay: OverlayWindow,
    private poeWindow: GameWindow,
    private gameConfig: GameConfig,
    private server: ServerEvents,
    private ocrWorker: OcrWorker
  ) {
    this.areaTracker = new WidgetAreaTracker(server, overlay)
    this.clipboard = new HostClipboard(logger)

    this.poeWindow.on('active-change', (isActive) => {
      process.nextTick(() => {
        if (isActive === this.poeWindow.isActive) {
          if (isActive) {
            this.register()
          } else {
            this.unregister()
          }
        }
      })
    })

    this.server.onEventAnyClient('CLIENT->MAIN::user-action', (e) => {
      if (e.action === 'stash-search') {
        stashSearch(e.text, this.clipboard, this.overlay)
      } else if (e.action === 'chat-command') {
        // Deathloom fork: trade companion button. Each click sends exactly one
        // chat message/command, like a chat hotkey (GGG's macro rule).
        const text = e.text.trim()
        if (!text || text.includes('\n') || !/^[/@%#$&]/.test(text)) {
          this.logger.write('warn [Shortcuts] chat-command ignored: not a single chat command')
          return
        }
        this.overlay.assertGameActive()
        typeInChat(text, true, this.clipboard)
      }
    })

    // Deathloom fork (backlog #6): hold the sheet key ~0.35 s for the hotkey card. Only
    // looks at that one key while the game is in front; nothing is sent to the game.
    uIOhook.on('keydown', (e) => {
      if (!this.sheetKey || !this.poeWindow.isActive) return
      const isSheet = UiohookToName[e.keycode] === this.sheetKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey
      if (!isSheet) { this.sheetCancel(); return }
      // key repeat while held
      if (this.sheetTimer !== undefined || this.sheetShown) return
      this.sheetTimer = setTimeout(() => {
        this.sheetTimer = undefined
        if (!this.poeWindow.isActive) return
        this.sheetShown = true
        this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::hotkey-sheet', payload: { show: true } })
      }, 350)
    })
    uIOhook.on('keyup', (e) => {
      if (this.sheetKey && UiohookToName[e.keycode] === this.sheetKey) this.sheetCancel()
    })
    this.poeWindow.on('active-change', (isActive) => { if (!isActive) this.sheetCancel() })

    // key logging (debug option) only while the game is active: never keys typed in other apps
    uIOhook.on('keydown', (e) => {
      if (!this.logKeys || !this.poeWindow.isActive) return
      const pressed = eventToString(e)
      this.logger.write(`debug [Shortcuts] Keydown ${pressed}`)
    })
    uIOhook.on('keyup', (e) => {
      if (!this.logKeys || !this.poeWindow.isActive) return
      this.logger.write(`debug [Shortcuts] Keyup ${UiohookToName[e.keycode] || 'not_supported_key'}`)
    })

    uIOhook.on('wheel', (e) => {
      if (!e.ctrlKey || !this.poeWindow.isActive || !this.stashScroll) return

      if (!isStashArea(e, this.poeWindow)) {
        if (e.rotation > 0) {
          uIOhook.keyTap(UiohookKey.ArrowRight)
        } else if (e.rotation < 0) {
          uIOhook.keyTap(UiohookKey.ArrowLeft)
        }
      }
    })
  }

  // Deathloom fork: set by main.ts (panel placement settings + the Orbhoarder window)
  panelOverlayOff?: (panel: string) => boolean
  // Deathloom fork (W15): set by main.ts (overlay + HUD give every click back to the game)
  giveClicksBack?: () => void
  openWindowView?: (view: string) => void

  updateActions (
    actions: ShortcutAction[],
    stashScroll: boolean,
    logKeys: boolean,
    restoreClipboard: boolean,
    language: string
  ) {
    this.stashScroll = stashScroll
    this.logKeys = logKeys
    this.clipboard.updateOptions(restoreClipboard)
    this.ocrWorker.updateOptions(language)

    const allShortcuts = new Set([
      'Ctrl + C', 'Ctrl + V', 'Ctrl + A',
      'Ctrl + F',
      'Ctrl + Enter',
      'Home', 'Delete', 'Enter',
      'ArrowUp', 'ArrowRight', 'ArrowLeft'
    ])

    this.hotkeysReserved = []
    for (const action of actions) {
      if (allShortcuts.has(action.shortcut) && action.action.type !== 'test-only') {
        this.hotkeysReserved.push(action.shortcut)
        this.logger.write(`error [Shortcuts] Hotkey "${action.shortcut}" reserved by the game will not be registered.`)
      }
    }
    actions = actions.filter(action => !allShortcuts.has(action.shortcut))

    const duplicates = new Set<string>()
    for (const action of actions) {
      if (allShortcuts.has(action.shortcut)) {
        this.logger.write(`error [Shortcuts] It is not possible to use the same hotkey "${action.shortcut}" for multiple actions.`)
        duplicates.add(action.shortcut)
      } else {
        allShortcuts.add(action.shortcut)
      }
    }
    this.actions = actions.filter(action =>
      !duplicates.has(action.shortcut) ||
      action.action.type === 'toggle-overlay')
  }

  private sheetCancel () {
    if (this.sheetTimer !== undefined) { clearTimeout(this.sheetTimer); this.sheetTimer = undefined }
    if (this.sheetShown) {
      this.sheetShown = false
      this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::hotkey-sheet', payload: { show: false } })
    }
  }

  // Deathloom fork (backlog #8): hotkeys for the health check
  hotkeyState () {
    return { taken: [...this.hotkeysTaken], reserved: [...this.hotkeysReserved], tried: this.hotkeysTried }
  }

  async ocrReady (): Promise<boolean> {
    return await this.ocrWorker.isReady()
  }

  private register () {
    this.hotkeysTried = true
    this.hotkeysTaken = []
    for (const entry of this.actions) {
      const isOk = globalShortcut.register(shortcutToElectron(entry.shortcut), () => {
        if (this.logKeys) {
          this.logger.write(`debug [Shortcuts] Action type: ${entry.action.type}`)
        }

        if (entry.keepModKeys) {
          const nonModKey = entry.shortcut.split(' + ').filter(key => !isModKey(key))[0]
          uIOhook.keyToggle(UiohookKey[nonModKey as UiohookKeyT], 'up')
        } else {
          entry.shortcut.split(' + ').reverse().forEach(key => { uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], 'up') })
        }

        if (entry.action.type === 'clicks-back') {
          // Deathloom fork (W15): safety key, the game gets every click back
          this.areaTracker.removeListeners()
          this.giveClicksBack?.()
        } else if (entry.action.type === 'toggle-overlay') {
          this.areaTracker.removeListeners()
          this.overlay.toggleActiveState()
        } else if (entry.action.type === 'paste-in-chat') {
          typeInChat(entry.action.text, entry.action.send, this.clipboard)
        } else if (entry.action.type === 'trigger-event') {
          // Deathloom fork: Ctrl+P opens Path of Building
          if (entry.action.target === 'open-pob') {
            this.openPob?.()
            return
          }
          // Deathloom fork (4 Dec 2026): Jump to anything needs the overlay focused to type in
          if (entry.action.target === 'command-palette') {
            this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::widget-action', payload: { target: 'command-palette' } })
            this.areaTracker.removeListeners()
            this.overlay.assertOverlayActive()
            return
          }
          this.server.sendEventTo('broadcast', {
            name: 'MAIN->CLIENT::widget-action',
            payload: { target: entry.action.target }
          })
          // Deathloom fork: build gear / campaign guide / trade companion pinned to the HUD window
          // toggle there, without opening the overlay
          // panels added in 1.0.63: target "panel:<panel>" (tree, atlas, session, market, overview)
          const extraPanel = entry.action.target.startsWith('panel:') && EXTRA.has(entry.action.target.slice(6)) ? entry.action.target.slice(6) as HudPanel : null
          const hudPanel: HudPanel | null = entry.action.target === 'campaign-guide' ? 'guide'
            : entry.action.target === 'trade-companion' ? 'trades'
              : entry.action.target === 'pob-gear' ? 'gear'
                : entry.action.target === 'market-search' ? 'search'
                  : entry.action.target === 'trade-board' ? 'board' : extraPanel
          if (hudPanel && this.hud?.isPinned(hudPanel)) {
            this.hud.togglePanel(hudPanel)
            return
          }
          // Deathloom fork: panel set to not show in the overlay: the hotkey opens
          // the Orbhoarder window on its tab instead (the game keeps focus)
          const placeKey = hudPanel ?? (entry.action.target === 'market-search' ? 'search' : entry.action.target === 'trade-board' ? 'board' : null)
          // Build progress has no overlay panel: unpinned, its hotkey always opens the window
          if (placeKey && (placeKey === 'progress' || this.panelOverlayOff?.(placeKey))) {
            this.openWindowView?.(WINDOW_VIEW[placeKey] ?? placeKey)
            return
          }
          // Deathloom fork: the build gear panel has buttons, so it needs the overlay focused;
          // unpinned guide / companion only show with the overlay active
          if (entry.action.target === 'pob-gear' || entry.action.target === 'market-search' || entry.action.target === 'trade-board' || hudPanel) {
            this.areaTracker.removeListeners()
            this.overlay.assertOverlayActive()
          }
        } else if (entry.action.type === 'stash-search') {
          stashSearch(entry.action.text, this.clipboard, this.overlay)
        } else if (entry.action.type === 'copy-item') {
          const { action } = entry

          const pressPosition = screen.getCursorScreenPoint()

          this.clipboard.readItemText()
            .then(clipboard => {
              this.areaTracker.removeListeners()
              this.server.sendEventTo('last-active', {
                name: 'MAIN->CLIENT::item-text',
                payload: { target: action.target, clipboard, position: pressPosition, focusOverlay: Boolean(action.focusOverlay) }
              })
              if (action.focusOverlay && this.overlay.wasUsedRecently) {
                this.overlay.assertOverlayActive()
              }
            }).catch(() => {})

          pressKeysToCopyItemText(
            (entry.keepModKeys) ? entry.shortcut.split(' + ').filter(key => isModKey(key)) : undefined,
            this.gameConfig.showModsKey
          )
        } else if (entry.action.type === 'ocr-text' && entry.action.target === 'heist-gems') {
          if (process.platform !== 'win32') return

          const { action } = entry
          const pressTime = Date.now()
          const imageData = this.poeWindow.screenshot()
          this.ocrWorker.findHeistGems({
            width: this.poeWindow.bounds.width,
            height: this.poeWindow.bounds.height,
            data: imageData
          }).then(result => {
            this.server.sendEventTo('last-active', {
              name: 'MAIN->CLIENT::ocr-text',
              payload: {
                target: action.target,
                pressTime,
                ocrTime: result.elapsed,
                paragraphs: result.recognized.map(p => p.text)
              }
            })
          }).catch(() => {})
        } else if (entry.action.type === 'ocr-text' && entry.action.target === 'scan') {
          // Deathloom fork (hotkey consolidation): one Scan key. Map scan first; when the
          // text read doesn't look like a map / waystone tooltip, the essence scan runs instead.
          this.scanMapMods(true)
        }
      })

      if (!isOk) {
        if (entry.action.type !== 'test-only') this.hotkeysTaken.push(entry.shortcut)
        this.logger.write(`warn [Shortcuts] Failed to register a shortcut "${entry.shortcut}". It is already registered by another application.`)
      }

      if (entry.action.type === 'test-only') {
        globalShortcut.unregister(shortcutToElectron(entry.shortcut))
      }
    }
    this.onHotkeysTaken?.([...this.hotkeysTaken])
  }

  private scanEssence (shot?: { imageData: ReturnType<GameWindow['screenshot']>, bounds: GameWindow['bounds'], cursor: { x: number, y: number } }) {
    const pressTime = Date.now()
    const send = (regions: string[][], ocrTime: number, error?: 'platform' | 'ocr-files') => {
      this.server.sendEventTo('last-active', {
        name: 'MAIN->CLIENT::ocr-text',
        payload: { target: 'essence-scan', pressTime, ocrTime, paragraphs: regions.flat(), regions, error }
      })
    }
    if (process.platform !== 'win32') { send([], 0, 'platform'); return }
    const bounds = shot?.bounds ?? this.poeWindow.bounds
    const cursor = shot?.cursor ?? screen.dipToScreenPoint(screen.getCursorScreenPoint())
    const imageData = shot?.imageData ?? this.poeWindow.screenshot()
    this.ocrWorker.readTextLines({
      width: bounds.width,
      height: bounds.height,
      data: imageData
    }, essenceScanRegions((cursor.x - bounds.x) / bounds.width, (cursor.y - bounds.y) / bounds.height))
      .then(result => { send(result.regions, result.elapsed) })
      .catch(() => { send([], 0, 'ocr-files') })
  }

  // fallbackToEssence: the Scan key; nothing map-like read → essence scan on the same picture
  private scanMapMods (fallbackToEssence = false) {
    const pressTime = Date.now()
    const position = screen.getCursorScreenPoint()
    const send = (paragraphs: string[], message?: string, ocrTime = 0) => {
      this.server.sendEventTo('last-active', {
        name: 'MAIN->CLIENT::ocr-text',
        payload: { target: 'map-scan', pressTime, ocrTime, paragraphs, message, position }
      })
    }
    if (process.platform !== 'win32') {
      send([], fallbackToEssence ? 'Scan works on Windows only.' : 'Map scan works on Windows only.')
      return
    }
    const bounds = this.poeWindow.bounds
    if (!bounds) {
      send([], 'The game window was not found.')
      return
    }
    const cursor = screen.dipToScreenPoint(position)
    const imageData = this.poeWindow.screenshot()
    this.ocrWorker.isReady().then(ready => {
      if (!ready) {
        send([], 'Screen reading (OCR) could not start. Restart Orbhoarder; if it keeps happening, reinstall it.')
        return
      }
      return this.ocrWorker.readMapMods(
        { width: bounds.width, height: bounds.height, data: imageData },
        { x: cursor.x - bounds.x, y: cursor.y - bounds.y }
      ).then(result => {
        const lines = result.lines.map(l => l.text)
        if (fallbackToEssence && !looksLikeMapTooltip(lines)) {
          this.scanEssence({ imageData, bounds, cursor })
          return
        }
        send(lines, undefined, result.elapsed)
      })
    }).catch(() => {
      if (fallbackToEssence) this.scanEssence({ imageData, bounds, cursor })
      else send([], 'Reading the screen failed.')
    })
  }

  private unregister () {
    globalShortcut.unregisterAll()
  }
}

// Deathloom fork (essence scan): where essence names show. Around the mouse (the label
// of the hovered essence monster) and the top-centre bar (name + mods of the hovered monster).
export function essenceScanRegions (cx: number, cy: number) {
  const regions = [{ x: 0.3, y: 0, w: 0.4, h: 0.2 }]
  if (cx >= 0 && cx <= 1 && cy >= 0 && cy <= 1) {
    regions.push({ x: cx - 0.17, y: cy - 0.3, w: 0.34, h: 0.36 })
  }
  return regions
}

function pressKeysToCopyItemText (pressedModKeys: string[] = [], showModsKey: string) {
  // 3.29: Copying an item's text now always copies the advanced description format.
  showModsKey = 'Ctrl'

  let keys = mergeTwoHotkeys('Ctrl + C', showModsKey).split(' + ')
  keys = keys.filter(key => key !== 'C')
  if (process.platform !== 'darwin') {
    // On non-Mac platforms, don't toggle keys that are already being pressed.
    //
    // For unknown reasons, we need to toggle pressed keys on Mac for advanced
    // mod descriptions to be copied. You can test this by setting the shortcut
    // to "Alt + any letter". They'll work with this line, but not if it's
    // commented out.
    keys = keys.filter(key => !pressedModKeys.includes(key))
  }

  for (const key of keys) {
    uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], 'down')
  }

  // finally press `C` to copy text
  uIOhook.keyTap(UiohookKey.C)

  keys.reverse()
  for (const key of keys) {
    uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], 'up')
  }
}

function isStashArea (mouse: UiohookWheelEvent, poeWindow: GameWindow): boolean {
  if (!poeWindow.bounds ||
      mouse.x > (poeWindow.bounds.x + poeWindow.uiSidebarWidth)) return false

  return (mouse.y > (poeWindow.bounds.y + poeWindow.bounds.height * 154 / 1600) &&
          mouse.y < (poeWindow.bounds.y + poeWindow.bounds.height * 1192 / 1600))
}

function eventToString (e: { keycode: number, ctrlKey: boolean, altKey: boolean, shiftKey: boolean }) {
  const { ctrlKey, shiftKey, altKey } = e

  let code = UiohookToName[e.keycode]
  if (!code) return 'not_supported_key'

  if (code === 'Shift' || code === 'Alt' || code === 'Ctrl') return code

  if (ctrlKey && shiftKey && altKey) code = `Ctrl + Shift + Alt + ${code}`
  else if (shiftKey && altKey) code = `Shift + Alt + ${code}`
  else if (ctrlKey && shiftKey) code = `Ctrl + Shift + ${code}`
  else if (ctrlKey && altKey) code = `Ctrl + Alt + ${code}`
  else if (altKey) code = `Alt + ${code}`
  else if (ctrlKey) code = `Ctrl + ${code}`
  else if (shiftKey) code = `Shift + ${code}`

  return code
}

function shortcutToElectron (shortcut: string) {
  return shortcut
    .split(' + ')
    .map(k => KeyToElectron[k as keyof typeof KeyToElectron])
    .join('+')
}
