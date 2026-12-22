// Deathloom fork: default Path of Building paths, so friends need no setup.
//
// - PoB folder: Orbhoarder's own copy of the PoB fork in
//   %LOCALAPPDATA%\Orbhoarder\PathOfBuilding (was ...\Loot Goblin\..., moved by app-folders.ts),
//   downloaded on first run (PobInstaller).
//   Older versions shipped it in resources\PathOfBuilding (still used if found).
// - Builds folder: PoB's build save path as its build sync recorded it in
//   BuildSync.json, else Documents\Loot Goblin\Builds (the bundled PoB's default
//   build save path; not the install folder, which updates replace).
// - Player: the player folder set in PoB's build sync (BuildSync.json: in
//   Documents\Loot Goblin\PathOfBuilding for the bundled copy, in src for a git
//   clone). With no player the builds folder itself is used (PoB without build sharing).
//
// Settings always win over these defaults; empty settings fields mean "default".

import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import { isInstalled } from './PobDownload'
import { safeSegment } from './BuildFiles'
import type { PobConfig } from '../../../ipc/types'
import { appLocalDir } from '../app-folders'

export interface PobDefaults {
  // '' when there is no bundled PoB (dev runs)
  pobDir: string
  buildsDir: string
  player: string
}

export interface PobDefaultsEnv {
  isPackaged: boolean
  resourcesPath: string
  documents: string
}

// the app's old name: Documents keeps it (the PoB fork reads Documents\Loot Goblin by name),
// so builds and PoB's settings stay where they are. The AppData folders moved to Orbhoarder.
export const APP_DOCS_FOLDER = 'Loot Goblin'

// Where Orbhoarder keeps its PoB (not the install folder: updates replace that,
// and not Roaming AppData: it's ~750 MB)
export function managedPobDir (): string {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  return appLocalDir(local, 'PathOfBuilding')
}

// PoB inside the install folder (Orbhoarder 1.0.x); '' if none
export function legacyPobDir (): string {
  if (!process.resourcesPath) return ''
  const dir = path.join(process.resourcesPath, 'PathOfBuilding')
  return fs.existsSync(path.join(dir, 'src', 'ImpactServer.lua')) ? dir : ''
}

// Setting that still points at the old copy inside the install folder: ignore it
// (also a setting that names the old %LOCALAPPDATA%\Loot Goblin\PathOfBuilding after the 22 Dec
// move to Orbhoarder: the default is that same copy, in its new place)
export function isLegacyPobSetting (dir: string): boolean {
  if (/[\\/]Loot Goblin[\\/]PathOfBuilding[\\/]?$/i.test(dir) && /appdata[\\/]local/i.test(dir) && !fs.existsSync(path.join(dir, 'src'))) return true
  return /[\\/]resources[\\/]PathOfBuilding[\\/]?$/i.test(dir) && !fs.existsSync(path.join(dir, 'src', 'ImpactServer.lua'))
}

// Orbhoarder's PoB once it's usable ('' while it's missing or still downloading)
export function bundledPobDir (_env?: PobDefaultsEnv): string {
  const dir = managedPobDir()
  if (isInstalled(dir)) return dir
  return legacyPobDir()
}

export function defaultBuildsDir (env: PobDefaultsEnv): string {
  return path.join(env.documents, APP_DOCS_FOLDER, 'Builds')
}

// Where PoB keeps its settings and BuildSync.json (same rule as PoB's Main.lua):
// bundled copy (src\bundled.cfg) -> Documents\Loot Goblin\PathOfBuilding, git clone -> src
export function pobUserDir (env: PobDefaultsEnv, pobDir: string): string {
  if (!pobDir || fs.existsSync(path.join(pobDir, 'src', 'bundled.cfg'))) {
    return path.join(env.documents, APP_DOCS_FOLDER, 'PathOfBuilding')
  }
  return path.join(pobDir, 'src')
}

function readBuildSync (env: PobDefaultsEnv, pobDir: string): any {
  try {
    return JSON.parse(fs.readFileSync(path.join(pobUserDir(env, pobDir), 'BuildSync.json'), 'utf8'))
  } catch {
    return null
  }
}

// Player folder from PoB's sync settings ('' if not set up)
export function syncPlayer (env: PobDefaultsEnv, pobDir = bundledPobDir(env)): string {
  const player = readBuildSync(env, pobDir)?.settings?.player
  return (typeof player === 'string' && /^[\w.-]+$/.test(player)) ? player : ''
}

// PoB's build save path as its build sync recorded it ('' if unknown)
export function syncBuildsDir (env: PobDefaultsEnv, pobDir = bundledPobDir(env)): string {
  const dir = readBuildSync(env, pobDir)?.buildPath
  return (typeof dir === 'string' && dir) ? path.normalize(dir).replace(/[\\/]+$/, '') : ''
}

// pobDir: the PoB folder from settings, if set (its sync settings decide the player)
export function pobDefaults (env: PobDefaultsEnv, pobDir = ''): PobDefaults {
  const bundled = bundledPobDir(env)
  const inUse = pobDir || bundled
  return {
    pobDir: bundled,
    buildsDir: syncBuildsDir(env, inUse) || defaultBuildsDir(env),
    player: syncPlayer(env, inUse)
  }
}

// Fills empty fields with the defaults
export function usablePlayer (name: string | undefined): string {
  const n = (name ?? '').trim()
  return n && safeSegment(n) ? n : ''
}

export function withDefaults (cfg: PobConfig, defaults: PobDefaults): PobConfig {
  return {
    ...cfg,
    pobDir: cfg.pobDir || defaults.pobDir,
    buildsDir: cfg.buildsDir || defaults.buildsDir,
    // Deathloom fork (F1 review): the player name becomes a folder name; one that
    // isn't a plain folder name ("..", "a/b", "C:") falls back to the builds folder
    player: usablePlayer(cfg.player || defaults.player)
  }
}
