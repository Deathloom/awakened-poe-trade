// Deathloom fork: which game Orbhoarder works with (PoE2 mode, phase 1).
// Pure helpers shared by main and renderer; unit-tested in tests/logic.test.mjs.

export type Game = 'poe1' | 'poe2'

export const GAMES: readonly Game[] = ['poe1', 'poe2']

// the game's window title (electron-overlay-window attaches by exact title)
export const GAME_WINDOW_TITLE: Record<Game, string> = {
  poe1: 'Path of Exile',
  poe2: 'Path of Exile 2'
}

// install / My Games folder name
export const GAME_FOLDER: Record<Game, string> = {
  poe1: 'Path of Exile',
  poe2: 'Path of Exile 2'
}

export const GAME_CONFIG_FILE: Record<Game, string> = {
  poe1: 'production_Config.ini',
  poe2: 'poe2_production_Config.ini'
}

export function asGame (value: unknown): Game {
  return value === 'poe2' ? 'poe2' : 'poe1'
}

// Window title after switching game: a custom title is kept, the other
// game's default title (or an empty one) follows the switch.
export function windowTitleOnSwitch (to: Game, current: string | null | undefined): string {
  const title = (current ?? '').trim()
  if (!title || GAMES.some(g => GAME_WINDOW_TITLE[g] === title)) return GAME_WINDOW_TITLE[to]
  return title
}

// Is this a path inside the PoE2 install (exe, logs)?
export function isPoe2Path (p: string): boolean {
  return /[\\/]Path of Exile 2[\\/]/i.test(p)
}

export function exeMatchesGame (exePath: string, game: Game): boolean {
  return isPoe2Path(exePath) === (game === 'poe2')
}

// Deathloom fork: which game a running PathOfExile*.exe belongs to. The window
// title ("Path of Exile 2") decides when it's a stock one; else the install
// folder name (a PoE2 install renamed to e.g. D:\PoE2 still has a PoE2 title).
export function processMatchesGame (exePath: string, windowTitle: string | null | undefined, game: Game): boolean {
  const byTitle = gameForWindowTitle((windowTitle ?? '').trim())
  return byTitle ? byTitle === game : exeMatchesGame(exePath, game)
}

// Deathloom fork: Steam library folders from steamapps/libraryfolders.vdf
// ("path"  "D:\\SteamLibrary"), so a game on another drive is found too.
export function parseSteamLibraries (vdf: string): string[] {
  const out: string[] = []
  for (const m of vdf.matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/g)) {
    const p = m[1].replace(/\\\\/g, '\\')
    if (p && !out.includes(p)) out.push(p)
  }
  return out
}

// Deathloom fork: the Client.txt / game config path set for this game. PoE1 and
// PoE2 have their own settings, so PoE2 mode never reads PoE1's files.
export function pathForGame (game: Game, poe1: string | null | undefined, poe2: string | null | undefined): string {
  return ((game === 'poe2' ? poe2 : poe1) ?? '').trim()
}

// Default trade league when the saved one is gone: the current challenge
// league (softcore, trade), else Standard, else the first one listed.
export function pickDefaultLeague (ids: readonly string[]): string | undefined {
  const permanent = /^(Standard|Hardcore|標準模式|專家模式)$/
  const hardcore = /^HC\b|Hardcore|專家/i
  const ssf = /SSF|Solo Self-Found/i
  const challenge = ids.find(id => !permanent.test(id) && !hardcore.test(id) && !ssf.test(id) && !/Ruthless/i.test(id))
  return challenge ?? ids.find(id => id === 'Standard') ?? ids[0]
}

// Deathloom fork (wave 6): automatic game switch. Settings → Game is Auto by
// default; PoE1 / PoE2 pin one game (manual override).
export type GameMode = 'auto' | Game

export function asGameMode (value: unknown): GameMode {
  return value === 'poe1' || value === 'poe2' ? value : 'auto'
}

// Which game a window title belongs to (default titles only)
export function gameForWindowTitle (title: string | null | undefined): Game | undefined {
  return GAMES.find(g => GAME_WINDOW_TITLE[g] === title)
}

// Deathloom fork (review 12 Dec 2026): the game whose window the overlay sits on, or
// undefined (no window, a custom title, or the library didn't say which title)
export function gameOfWindow (attachedTitle: string | null | undefined): Game | undefined {
  return gameForWindowTitle(attachedTitle)
}

// Settings → Game pins one game, but the overlay sits on the other game's window
export function pinnedMismatch (mode: GameMode, playing: Game | undefined): { pinned: Game, playing: Game } | null {
  if (mode === 'auto' || !playing || playing === mode) return null
  return { pinned: mode, playing }
}

export function isDefaultWindowTitle (title: string | null | undefined): boolean {
  const t = (title ?? '').trim()
  return !t || gameForWindowTitle(t) !== undefined
}

// Titles the overlay watches. Auto with the stock titles watches both games when
// the overlay library can (live switch); otherwise the current game's title only
// (then Orbhoarder relaunches itself when the other game starts). A custom
// window title is watched on its own and turns Auto off.
export function overlayTitles (opts: { mode: GameMode, game: Game, windowTitle: string | null | undefined, multiTitle: boolean }): { titles: string[], auto: boolean, live: boolean } {
  const custom = (opts.windowTitle ?? '').trim()
  if (custom && !isDefaultWindowTitle(custom)) return { titles: [custom], auto: false, live: false }
  const auto = opts.mode === 'auto'
  if (opts.multiTitle) {
    // both titles even when one game is pinned, so switching mode needs no restart
    return { titles: GAMES.map(g => GAME_WINDOW_TITLE[g]), auto, live: true }
  }
  const game = opts.mode === 'auto' ? opts.game : opts.mode
  return { titles: [GAME_WINDOW_TITLE[game]], auto, live: false }
}

// Game window titles in `tasklist /V /FO CSV /NH` output (fallback detection;
// the last CSV column is the window title)
export function gamesInTasklist (stdout: string): Game[] {
  const found = new Set<Game>()
  for (const line of stdout.split(/\r?\n/)) {
    const m = /"([^"]*)"\s*$/.exec(line.trim())
    const game = m ? gameForWindowTitle(m[1]) : undefined
    if (game) found.add(game)
  }
  return GAMES.filter(g => found.has(g))
}

// Settings changes for a switch: each game keeps its own league; a custom window
// title is kept. Returns false when nothing changes.
export interface GameSwitchable {
  game: Game
  leagueId?: string
  leagueIdByGame?: Partial<Record<Game, string>>
  windowTitle: string
}
export function applyGameSwitch (cfg: GameSwitchable, to: Game): boolean {
  const from = cfg.game
  if (to === from) return false
  const byGame = { ...cfg.leagueIdByGame }
  if (cfg.leagueId) byGame[from] = cfg.leagueId
  cfg.leagueIdByGame = byGame
  cfg.leagueId = byGame[to]
  cfg.windowTitle = windowTitleOnSwitch(to, cfg.windowTitle)
  cfg.game = to
  return true
}

// 30 Dec 2026 (idea H4): the tray's "Switch to Path of Exile 1/2" items
export function trayGameSwitch (target: string): Game | null {
  return target === 'switch-game-poe1' ? 'poe1' : target === 'switch-game-poe2' ? 'poe2' : null
}

// Deathloom fork (wave 6): panels and Orbhoarder window tabs that only work for
// PoE1 (PoB builds, PoE1 campaign / atlas / league planners, poe.ninja PoE1
// prices). Hidden everywhere while PoE2 is the active game.
// PoE2 parity P3: the campaign guide ('guide', Levelling tab) and the cheat sheets
// ('cheats') have PoE2 versions now. P4: Build tab, gear/tree/progress panels run on
// PoB-PoE2 (main/src/pob/Pob2Lite.ts). Codex tools: the Craft tab shows in PoE2 with
// its Divine re-roll and Jewel finders parts (CraftBody.vue hides the PoE1-only parts).
// App review wave R (1 Dec 2026): Profit shows in PoE2 too (Currency counter, plus
// Loot split and Farming in the panel); its PoE1-only sub-tabs hide themselves.
export const POE1_ONLY_PANELS: ReadonlySet<string> = new Set(['atlas'])
export const POE1_ONLY_VIEWS: ReadonlySet<string> = new Set<string>()
// review 12 Dec 2026: overlay widgets that are PoE1 tools (Delve grid; Item search reads
// PoE1 item names and shows chaos prices). Hidden from the widget menu in PoE2.
export const POE1_ONLY_WIDGETS: ReadonlySet<string> = new Set(['delve-grid'])
